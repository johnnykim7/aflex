"""Project CRUD API (v3)."""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional

from backend.app.db import get_conn

router = APIRouter(prefix="/api/projects", tags=["projects"])


class ProjectCreate(BaseModel):
    title: str
    description: Optional[str] = None


class ProjectUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None


@router.post("")
def create_project(body: ProjectCreate):
    if not body.title or not body.title.strip():
        raise HTTPException(status_code=400, detail="Title is required")
    if len(body.title) > 100:
        raise HTTPException(status_code=400, detail="Title must be 100 characters or less")

    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute(
            "INSERT INTO projects (title, description) VALUES (?, ?)",
            (body.title.strip(), body.description),
        )
        project_id = cur.lastrowid

        # Auto-create empty workflow for the project
        cur.execute(
            "INSERT INTO workflows (project_id) VALUES (?)",
            (project_id,),
        )
        conn.commit()

        cur.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
        row = cur.fetchone()
    finally:
        conn.close()

    return _project_dict(row)


@router.get("")
def list_projects():
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM projects ORDER BY updated_at DESC")
        rows = cur.fetchall()
    finally:
        conn.close()

    return [_project_dict(r) for r in rows]


@router.get("/{project_id}")
def get_project(project_id: int):
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
        row = cur.fetchone()
    finally:
        conn.close()

    if not row:
        raise HTTPException(status_code=404, detail="Project not found")
    return _project_dict(row)


@router.put("/{project_id}")
def update_project(project_id: int, body: ProjectUpdate):
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Project not found")

        title = body.title.strip() if body.title is not None else row["title"]
        description = body.description if body.description is not None else row["description"]

        if not title:
            raise HTTPException(status_code=400, detail="Title is required")
        if len(title) > 100:
            raise HTTPException(status_code=400, detail="Title must be 100 characters or less")

        cur.execute(
            "UPDATE projects SET title = ?, description = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            (title, description, project_id),
        )
        conn.commit()

        cur.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
        row = cur.fetchone()
    finally:
        conn.close()

    return _project_dict(row)


@router.delete("/{project_id}")
def delete_project(project_id: int):
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Project not found")

        # Reject deletion if running jobs exist
        cur.execute(
            "SELECT COUNT(*) as cnt FROM jobs WHERE project_id = ? AND status IN ('queued', 'running')",
            (project_id,),
        )
        count = cur.fetchone()["cnt"]
        if count > 0:
            raise HTTPException(
                status_code=409,
                detail="Cannot delete project with running jobs",
            )

        cur.execute("DELETE FROM projects WHERE id = ?", (project_id,))
        conn.commit()
    finally:
        conn.close()

    return {"ok": True}


@router.get("/{project_id}/assets")
def list_project_assets(project_id: int):
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Project not found")

        cur.execute(
            "SELECT * FROM assets WHERE project_id = ? ORDER BY created_at DESC",
            (project_id,),
        )
        rows = cur.fetchall()
    finally:
        conn.close()

    from backend.app.assets import _asset_dict
    return [_asset_dict(r) for r in rows]


def _project_dict(row) -> dict:
    return {
        "id": row["id"],
        "title": row["title"],
        "description": row["description"],
        "thumbnail_url": row["thumbnail_url"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }
