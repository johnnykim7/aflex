"""Job execution engine and API (v3)."""

import asyncio
import json
import uuid
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, HTTPException

from backend.app.db import get_conn
from backend.app.adapters.registry import AdapterRegistry

router = APIRouter(tags=["jobs"])

BASE_DIR = Path(__file__).resolve().parents[2]
ASSETS_DIR = BASE_DIR / "data" / "assets"

# Track running tasks so we can cancel them
_running_tasks: dict[int, asyncio.Task] = {}


# ── DAG utilities ──


def _topo_sort(nodes: list[dict], edges: list[dict]) -> list[str]:
    """Topological sort of workflow nodes using Kahn's algorithm.

    Returns list of node IDs in execution order.
    """
    graph: dict[str, list[str]] = defaultdict(list)
    in_degree: dict[str, int] = {}

    node_ids = {n["id"] for n in nodes}
    for nid in node_ids:
        in_degree[nid] = 0

    for edge in edges:
        src = edge.get("source")
        tgt = edge.get("target")
        if src in node_ids and tgt in node_ids:
            graph[src].append(tgt)
            in_degree[tgt] = in_degree.get(tgt, 0) + 1

    queue = [nid for nid in node_ids if in_degree.get(nid, 0) == 0]
    queue.sort()  # deterministic order
    result = []

    while queue:
        node = queue.pop(0)
        result.append(node)
        for neighbor in sorted(graph[node]):
            in_degree[neighbor] -= 1
            if in_degree[neighbor] == 0:
                queue.append(neighbor)

    if len(result) != len(node_ids):
        raise ValueError("Workflow contains a cycle")

    return result


def _get_node_inputs(node_id: str, edges: list[dict], node_outputs: dict) -> dict:
    """Gather outputs from upstream nodes connected to this node."""
    inputs = {}
    for edge in edges:
        if edge.get("target") == node_id:
            src_id = edge["source"]
            src_handle = edge.get("sourceHandle", "output")
            if src_id in node_outputs:
                inputs[src_handle] = node_outputs[src_id]
    return inputs


# ── Node execution ──


async def _execute_node(node: dict, inputs: dict, project_id: int) -> dict:
    """Execute a single workflow node and return its output dict."""
    data = node.get("data", {})
    # React Flow stores component type in node.type ("custom"),
    # actual node type is in node.data.nodeType
    node_type = data.get("nodeType", node.get("type", ""))
    params = data.get("params", {})

    if node_type == "text_input":
        return {"text": params.get("text", "")}

    if node_type == "image_upload":
        asset_id = params.get("asset_id") or params.get("assetId")
        return {"asset_id": asset_id, "type": "image"}

    if node_type == "audio_upload":
        asset_id = params.get("asset_id") or params.get("assetId")
        return {"asset_id": asset_id, "type": "audio"}

    if node_type in ("text_to_image", "text_to_video", "image_to_image",
                      "text_to_audio", "text_to_speech", "face_swap"):
        adapter = AdapterRegistry.get_for_type(node_type)
        if adapter:
            merged = {**params, **inputs}
            result = await adapter.generate(node_type, merged)
            return result
        ext = "mp3" if node_type in ("text_to_audio", "text_to_speech") else "mp4"
        return {"file": f"mock_{node_type}_{uuid.uuid4().hex[:8]}.{ext}", "mock": True}

    if node_type == "trim":
        return {"type": "trim", "params": params, "inputs": inputs}

    if node_type == "merge":
        return {"type": "merge", "params": params, "inputs": inputs}

    if node_type == "preview":
        return inputs if inputs else {"type": "preview"}

    if node_type == "export":
        return {"type": "export", "inputs": inputs, "exported": True}

    return {"type": node_type, "params": params, "inputs": inputs}


# ── Job runner ──


async def _run_job(job_id: int, project_id: int, workflow_data: dict):
    """Execute all nodes in a job sequentially in topological order."""
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute(
            "UPDATE jobs SET status = 'running', started_at = ? WHERE id = ?",
            (datetime.now(timezone.utc).isoformat(), job_id),
        )
        conn.commit()
    finally:
        conn.close()

    nodes = workflow_data.get("nodes", [])
    edges = workflow_data.get("edges", [])
    node_map = {n["id"]: n for n in nodes}

    try:
        order = _topo_sort(nodes, edges)
    except ValueError as e:
        _fail_job(job_id, str(e))
        return

    node_outputs: dict[str, dict] = {}

    for node_id in order:
        # Check if job was cancelled
        conn = get_conn()
        try:
            cur = conn.cursor()
            cur.execute("SELECT status FROM jobs WHERE id = ?", (job_id,))
            row = cur.fetchone()
            if row and row["status"] == "cancelled":
                # Mark remaining node_tasks as cancelled
                cur.execute(
                    "UPDATE node_tasks SET status = 'cancelled' WHERE job_id = ? AND status = 'pending'",
                    (job_id,),
                )
                conn.commit()
                return
        finally:
            conn.close()

        node = node_map[node_id]
        inputs = _get_node_inputs(node_id, edges, node_outputs)

        # Update node_task to running
        conn = get_conn()
        try:
            cur = conn.cursor()
            cur.execute(
                "UPDATE node_tasks SET status = 'running', started_at = ?, input_data = ? WHERE job_id = ? AND node_id = ?",
                (datetime.now(timezone.utc).isoformat(), json.dumps(inputs, default=str), job_id, node_id),
            )
            conn.commit()
        finally:
            conn.close()

        try:
            output = await _execute_node(node, inputs, project_id)
            node_outputs[node_id] = output

            conn = get_conn()
            try:
                cur = conn.cursor()
                cur.execute(
                    "UPDATE node_tasks SET status = 'succeeded', output_data = ?, finished_at = ? WHERE job_id = ? AND node_id = ?",
                    (json.dumps(output, default=str), datetime.now(timezone.utc).isoformat(), job_id, node_id),
                )
                conn.commit()
            finally:
                conn.close()

        except Exception as e:
            conn = get_conn()
            try:
                cur = conn.cursor()
                cur.execute(
                    "UPDATE node_tasks SET status = 'failed', error_message = ?, finished_at = ? WHERE job_id = ? AND node_id = ?",
                    (str(e), datetime.now(timezone.utc).isoformat(), job_id, node_id),
                )
                # Mark downstream nodes as skipped
                cur.execute(
                    "UPDATE node_tasks SET status = 'skipped' WHERE job_id = ? AND status = 'pending'",
                    (job_id,),
                )
                conn.commit()
            finally:
                conn.close()

            _fail_job(job_id, f"Node {node_id} failed: {e}")
            return

    # All nodes succeeded
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute(
            "UPDATE jobs SET status = 'succeeded', finished_at = ? WHERE id = ?",
            (datetime.now(timezone.utc).isoformat(), job_id),
        )
        conn.commit()
    finally:
        conn.close()

    _running_tasks.pop(job_id, None)


def _fail_job(job_id: int, error: str):
    """Mark a job as failed."""
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute(
            "UPDATE jobs SET status = 'failed', error_message = ?, finished_at = ? WHERE id = ?",
            (error, datetime.now(timezone.utc).isoformat(), job_id),
        )
        conn.commit()
    finally:
        conn.close()
    _running_tasks.pop(job_id, None)


# ── API routes ──


@router.post("/api/projects/{project_id}/jobs")
async def create_job(project_id: int):
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Project not found")

        cur.execute("SELECT data FROM workflows WHERE project_id = ?", (project_id,))
        wf = cur.fetchone()
        if not wf:
            raise HTTPException(status_code=404, detail="Workflow not found")

        workflow_data = json.loads(wf["data"])
        nodes = workflow_data.get("nodes", [])
        if not nodes:
            raise HTTPException(status_code=400, detail="Workflow has no nodes")

        snapshot = wf["data"]

        cur.execute(
            "INSERT INTO jobs (project_id, workflow_snapshot) VALUES (?, ?)",
            (project_id, snapshot),
        )
        job_id = cur.lastrowid

        # Create node_task records for each node
        edges = workflow_data.get("edges", [])
        try:
            order = _topo_sort(nodes, edges)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

        node_map = {n["id"]: n for n in nodes}
        for node_id in order:
            node = node_map[node_id]
            # React Flow stores "custom" in node.type; actual type is in data.nodeType
            actual_type = node.get("data", {}).get("nodeType", node.get("type", "unknown"))
            cur.execute(
                "INSERT INTO node_tasks (job_id, node_id, node_type) VALUES (?, ?, ?)",
                (job_id, node_id, actual_type),
            )

        conn.commit()
    finally:
        conn.close()

    # Start async execution
    task = asyncio.create_task(_run_job(job_id, project_id, workflow_data))
    _running_tasks[job_id] = task

    return _get_job_detail(job_id)


@router.get("/api/jobs/{job_id}")
def get_job(job_id: int):
    result = _get_job_detail(job_id)
    if not result:
        raise HTTPException(status_code=404, detail="Job not found")
    return result


@router.post("/api/jobs/{job_id}/cancel")
def cancel_job(job_id: int):
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT status FROM jobs WHERE id = ?", (job_id,))
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Job not found")

        if row["status"] not in ("queued", "running"):
            raise HTTPException(status_code=400, detail="Job cannot be cancelled")

        cur.execute(
            "UPDATE jobs SET status = 'cancelled', finished_at = ? WHERE id = ?",
            (datetime.now(timezone.utc).isoformat(), job_id),
        )
        cur.execute(
            "UPDATE node_tasks SET status = 'cancelled' WHERE job_id = ? AND status IN ('pending', 'running')",
            (job_id,),
        )
        conn.commit()
    finally:
        conn.close()

    # Cancel the asyncio task if running
    task = _running_tasks.pop(job_id, None)
    if task and not task.done():
        task.cancel()

    return _get_job_detail(job_id)


@router.get("/api/projects/{project_id}/jobs")
def list_project_jobs(project_id: int):
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Project not found")

        cur.execute(
            "SELECT * FROM jobs WHERE project_id = ? ORDER BY created_at DESC",
            (project_id,),
        )
        rows = cur.fetchall()
    finally:
        conn.close()

    return [_job_dict(r) for r in rows]


# ── Helpers ──


def _get_job_detail(job_id: int) -> Optional[dict]:
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM jobs WHERE id = ?", (job_id,))
        job_row = cur.fetchone()
        if not job_row:
            return None

        cur.execute(
            "SELECT * FROM node_tasks WHERE job_id = ? ORDER BY id",
            (job_id,),
        )
        task_rows = cur.fetchall()
    finally:
        conn.close()

    result = _job_dict(job_row)
    result["node_tasks"] = [_node_task_dict(t) for t in task_rows]
    return result


def _job_dict(row) -> dict:
    return {
        "id": row["id"],
        "project_id": row["project_id"],
        "status": row["status"],
        "error_message": row["error_message"],
        "started_at": row["started_at"],
        "finished_at": row["finished_at"],
        "created_at": row["created_at"],
    }


def _node_task_dict(row) -> dict:
    return {
        "id": row["id"],
        "job_id": row["job_id"],
        "node_id": row["node_id"],
        "node_type": row["node_type"],
        "status": row["status"],
        "input_data": json.loads(row["input_data"]) if row["input_data"] else None,
        "output_data": json.loads(row["output_data"]) if row["output_data"] else None,
        "error_message": row["error_message"],
        "started_at": row["started_at"],
        "finished_at": row["finished_at"],
    }
