"""Asset management API (v3)."""

import uuid
import json
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, HTTPException, UploadFile, File, Form

from backend.app.db import get_conn

router = APIRouter(prefix="/api/assets", tags=["assets"])

BASE_DIR = Path(__file__).resolve().parents[2]
ASSETS_DIR = BASE_DIR / "data" / "assets"

# Extension to asset type mapping
_EXT_TYPE_MAP = {
    ".jpg": "image",
    ".jpeg": "image",
    ".png": "image",
    ".webp": "image",
    ".gif": "image",
    ".mp4": "video",
    ".mov": "video",
    ".avi": "video",
    ".mkv": "video",
    ".mp3": "audio",
    ".wav": "audio",
    ".aac": "audio",
    ".ogg": "audio",
}


def _ensure_asset_dirs():
    """Create asset subdirectories if they don't exist."""
    for sub in ("images", "videos", "audio"):
        (ASSETS_DIR / sub).mkdir(parents=True, exist_ok=True)


def _type_subdir(asset_type: str) -> str:
    """Map asset type to storage subdirectory name."""
    return {"image": "images", "video": "videos", "audio": "audio"}[asset_type]


def _asset_dict(row) -> dict:
    """Convert a sqlite3.Row to a JSON-serializable dict."""
    asset_type = row["type"]
    subdir = _type_subdir(asset_type)
    return {
        "id": row["id"],
        "project_id": row["project_id"],
        "type": asset_type,
        "filename": row["filename"],
        "original_name": row["original_name"],
        "size_bytes": row["size_bytes"],
        "metadata": json.loads(row["metadata"]) if row["metadata"] else None,
        "source": row["source"],
        "job_id": row["job_id"],
        "node_id": row["node_id"],
        "url": f"/media/assets/{subdir}/{row['filename']}",
        "created_at": row["created_at"],
    }


@router.get("")
def list_assets(type: Optional[str] = None, project_id: Optional[int] = None):
    conn = get_conn()
    try:
        cur = conn.cursor()
        query = "SELECT * FROM assets WHERE 1=1"
        params: list = []

        if type:
            query += " AND type = ?"
            params.append(type)
        if project_id is not None:
            query += " AND project_id = ?"
            params.append(project_id)

        query += " ORDER BY created_at DESC"
        cur.execute(query, params)
        rows = cur.fetchall()
    finally:
        conn.close()

    return [_asset_dict(r) for r in rows]


@router.get("/{asset_id}")
def get_asset(asset_id: int):
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM assets WHERE id = ?", (asset_id,))
        row = cur.fetchone()
    finally:
        conn.close()

    if not row:
        raise HTTPException(status_code=404, detail="Asset not found")
    return _asset_dict(row)


@router.post("")
def upload_asset(
    file: UploadFile = File(...),
    project_id: Optional[int] = Form(None),
):
    _ensure_asset_dirs()

    original_name = Path(file.filename).name if file.filename else ""
    if not original_name:
        raise HTTPException(status_code=400, detail="Invalid filename")

    ext = Path(original_name).suffix.lower()
    asset_type = _EXT_TYPE_MAP.get(ext)
    if not asset_type:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type: {ext}",
        )

    # Validate project_id if provided
    if project_id is not None:
        conn = get_conn()
        try:
            cur = conn.cursor()
            cur.execute("SELECT id FROM projects WHERE id = ?", (project_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail="Project not found")
        finally:
            conn.close()

    # Generate unique filename
    unique_name = f"{uuid.uuid4().hex}{ext}"
    subdir = _type_subdir(asset_type)
    dest = ASSETS_DIR / subdir / unique_name

    # Write file to disk
    total_size = 0
    try:
        with open(dest, "wb") as buf:
            while True:
                chunk = file.file.read(1024 * 1024)
                if not chunk:
                    break
                total_size += len(chunk)
                buf.write(chunk)
    except Exception as e:
        dest.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail=f"Upload failed: {e}")

    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute(
            """INSERT INTO assets
               (project_id, type, filename, path, original_name, size_bytes, source)
               VALUES (?, ?, ?, ?, ?, ?, 'upload')""",
            (project_id, asset_type, unique_name, str(dest), original_name, total_size),
        )
        conn.commit()
        asset_id = cur.lastrowid

        cur.execute("SELECT * FROM assets WHERE id = ?", (asset_id,))
        row = cur.fetchone()
    finally:
        conn.close()

    return _asset_dict(row)


@router.delete("/{asset_id}")
def delete_asset(asset_id: int):
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM assets WHERE id = ?", (asset_id,))
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Asset not found")

        # Remove file from disk
        file_path = Path(row["path"])
        file_path.unlink(missing_ok=True)

        cur.execute("DELETE FROM assets WHERE id = ?", (asset_id,))
        conn.commit()
    finally:
        conn.close()

    return {"ok": True}
