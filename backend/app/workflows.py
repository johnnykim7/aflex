"""Workflow API (v3)."""

import json

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from backend.app.db import get_conn

router = APIRouter(tags=["workflows"])


class WorkflowUpdate(BaseModel):
    data: dict


@router.get("/api/projects/{project_id}/workflow")
def get_workflow(project_id: int):
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Project not found")

        cur.execute(
            "SELECT * FROM workflows WHERE project_id = ?", (project_id,)
        )
        row = cur.fetchone()
    finally:
        conn.close()

    if not row:
        raise HTTPException(status_code=404, detail="Workflow not found")

    return {
        "id": row["id"],
        "project_id": row["project_id"],
        "data": json.loads(row["data"]),
        "updated_at": row["updated_at"],
    }


@router.put("/api/projects/{project_id}/workflow")
def save_workflow(project_id: int, body: WorkflowUpdate):
    data_str = json.dumps(body.data, ensure_ascii=False)

    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Project not found")

        cur.execute(
            "SELECT id FROM workflows WHERE project_id = ?", (project_id,)
        )
        wf = cur.fetchone()
        if not wf:
            raise HTTPException(status_code=404, detail="Workflow not found")

        cur.execute(
            "UPDATE workflows SET data = ?, updated_at = CURRENT_TIMESTAMP WHERE project_id = ?",
            (data_str, project_id),
        )
        cur.execute(
            "UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            (project_id,),
        )
        conn.commit()

        cur.execute(
            "SELECT * FROM workflows WHERE project_id = ?", (project_id,)
        )
        row = cur.fetchone()
    finally:
        conn.close()

    return {
        "id": row["id"],
        "project_id": row["project_id"],
        "data": json.loads(row["data"]),
        "updated_at": row["updated_at"],
    }
