from fastapi import FastAPI, UploadFile, File
from pathlib import Path
import shutil
import sqlite3

app = FastAPI(title="AFLIX Demo API", version="0.1.0")

VIDEO_DIR = Path("data/videos")
DB_PATH = Path("data/aflix.db")

VIDEO_DIR.mkdir(parents=True, exist_ok=True)


def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_conn()
    cur = conn.cursor()

    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS videos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT,
            path TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
        """
    )

    conn.commit()
    conn.close()


@app.on_event("startup")
def startup():
    init_db()


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/api/videos")
def upload_video(file: UploadFile = File(...)):

    filepath = VIDEO_DIR / file.filename

    with open(filepath, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    conn = get_conn()
    cur = conn.cursor()

    cur.execute(
        "INSERT INTO videos (filename, path) VALUES (?, ?)",
        (file.filename, str(filepath)),
    )

    conn.commit()

    video_id = cur.lastrowid

    conn.close()

    return {
        "id": video_id,
        "filename": file.filename
    }

@app.get("/api/videos")
def list_videos():

    conn = get_conn()
    cur = conn.cursor()

    cur.execute("SELECT id, filename, created_at FROM videos ORDER BY id DESC")

    rows = cur.fetchall()

    conn.close()

    return [
        {
            "id": row["id"],
            "filename": row["filename"],
            "created_at": row["created_at"],
        }
        for row in rows
    ]
