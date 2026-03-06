from fastapi import FastAPI, UploadFile, File
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pathlib import Path
import shutil
import sqlite3
import os
import subprocess
from typing import Optional

# Resolve paths relative to the repo root (so it works no matter where uvicorn is launched from)
BASE_DIR = Path(__file__).resolve().parents[2]

VIDEO_DIR = BASE_DIR / "data" / "videos"
THUMB_DIR = BASE_DIR / "data" / "thumbs"
DB_PATH = BASE_DIR / "data" / "aflix.db"

# ffmpeg is optional (used for thumbnail generation). If it's not installed,
# uploads should still succeed.
FFMPEG_BIN = shutil.which("ffmpeg")
FFPROBE_BIN = shutil.which("ffprobe")

FRONTEND_DIR = BASE_DIR / "frontend"
FRONTEND_INDEX = FRONTEND_DIR / "index.html"

VIDEO_DIR.mkdir(parents=True, exist_ok=True)
THUMB_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH.parent.mkdir(parents=True, exist_ok=True)
# Serve uploaded videos via HTTP
app = FastAPI(title="AFLIX Demo API", version="0.1.0")
app.mount("/media", StaticFiles(directory=str(BASE_DIR / "data")), name="media")
app.mount("/frontend", StaticFiles(directory=str(FRONTEND_DIR)), name="frontend")

@app.get("/", include_in_schema=False)
def home():
    # Serve the minimal frontend (index.html)
    return FileResponse(FRONTEND_INDEX)

@app.get("/watch.html", include_in_schema=False)
def watch_page():
    # Convenience: allow /watch.html?file=... to work (serves frontend/watch.html)
    return FileResponse(FRONTEND_DIR / "watch.html")

@app.get("/index.html", include_in_schema=False)
def index_page():
    # Convenience alias
    return RedirectResponse(url="/")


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

def get_video_duration_seconds(filepath: Path) -> Optional[int]:
    """Return duration in whole seconds using ffprobe, or None if unavailable."""
    if not FFPROBE_BIN:
        if not os.environ.get("AFLIX_FFPROBE_MISSING_LOGGED"):
            print("[duration] ffprobe not found in PATH; duration will be skipped")
            os.environ["AFLIX_FFPROBE_MISSING_LOGGED"] = "1"
        return None

    try:
        res = subprocess.run(
            [
                FFPROBE_BIN,
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                str(filepath),
            ],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )

        if res.returncode != 0:
            print(f"[duration] ffprobe failed (rc={res.returncode}) for {filepath}: {res.stderr}")
            return None

        raw = (res.stdout or "").strip()
        if not raw:
            return None

        return int(float(raw))
    except Exception as e:
        print(f"[duration] duration probe error for {filepath}: {e}")
        return None

@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/api/videos")
def upload_video(file: UploadFile = File(...)):

    filepath = VIDEO_DIR / file.filename

    with open(filepath, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    # Generate thumbnail using ffmpeg (1 second frame). If ffmpeg is missing,
    # skip thumbnail generation without failing the upload.
    thumb_path = THUMB_DIR / f"{Path(file.filename).stem}.jpg"
    thumb_generated = False

    if not FFMPEG_BIN:
        # Log once per process; simple guard via env var
        if not os.environ.get("AFLIX_FFMPEG_MISSING_LOGGED"):
            print("[thumb] ffmpeg not found in PATH; thumbnails will be skipped")
            os.environ["AFLIX_FFMPEG_MISSING_LOGGED"] = "1"
    else:
        try:
            res = subprocess.run(
                [
                    FFMPEG_BIN,
                    "-y",
                    "-i",
                    str(filepath),
                    "-ss",
                    "00:00:01",
                    "-vframes",
                    "1",
                    str(thumb_path),
                ],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.PIPE,
                text=True,
            )
            if res.returncode != 0:
                # Don't fail the upload, but log why thumbnail generation failed
                print(f"[thumb] ffmpeg failed (rc={res.returncode}) for {filepath}: {res.stderr}")
            else:
                thumb_generated = thumb_path.exists()
        except Exception as e:
            print(f"[thumb] thumbnail generation error for {filepath}: {e}")

    duration = get_video_duration_seconds(filepath)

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
        "filename": file.filename,
        "duration": duration,
        "url": f"/media/videos/{file.filename}",
        # Only return thumbnail URL if we actually have a file
        "thumbnail": (f"/media/thumbs/{Path(file.filename).stem}.jpg" if thumb_generated else None),
    }

@app.get("/api/videos")
def list_videos():

    conn = get_conn()
    cur = conn.cursor()

    cur.execute("SELECT id, filename, path, created_at FROM videos ORDER BY id DESC")

    rows = cur.fetchall()

    conn.close()

    return [
        {
            "id": row["id"],
            "filename": row["filename"],
            "duration": get_video_duration_seconds(Path(row["path"])),
            "created_at": row["created_at"],
            "url": f"/media/videos/{row['filename']}",
            "thumbnail": (
                f"/media/thumbs/{Path(row['filename']).stem}.jpg"
                if (THUMB_DIR / f"{Path(row['filename']).stem}.jpg").exists()
                else None
            ),
        }
        for row in rows
    ]
