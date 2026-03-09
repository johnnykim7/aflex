from contextlib import asynccontextmanager

from fastapi import FastAPI, UploadFile, File, Form, Header, HTTPException
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pathlib import Path
import shutil
import os
import subprocess
from typing import Optional

from backend.app.db import get_conn, init_db

# Resolve paths relative to the repo root (so it works no matter where uvicorn is launched from)
BASE_DIR = Path(__file__).resolve().parents[2]

VIDEO_DIR = BASE_DIR / "data" / "videos"
THUMB_DIR = BASE_DIR / "data" / "thumbs"
HLS_DIR = BASE_DIR / "data" / "hls"

# Upload API key — set AFLIX_UPLOAD_KEY env var to require authentication.
# When empty or unset, upload auth is disabled (open access).
UPLOAD_KEY = os.environ.get("AFLIX_UPLOAD_KEY", "")

# Maximum upload file size (default 500MB). Override with AFLIX_MAX_UPLOAD_MB env var.
MAX_UPLOAD_BYTES = int(os.environ.get("AFLIX_MAX_UPLOAD_MB", "500")) * 1024 * 1024

# ffmpeg is optional (used for thumbnail generation). If it's not installed,
# uploads should still succeed.
VALID_CATEGORIES = {"originals", "awards", "creative"}

FFMPEG_BIN = shutil.which("ffmpeg")
FFPROBE_BIN = shutil.which("ffprobe")

FRONTEND_DIR = BASE_DIR / "frontend"
FRONTEND_INDEX = FRONTEND_DIR / "index.html"
FRONTEND_BROWSE = FRONTEND_DIR / "browse.html"
FRONTEND_LANDING = FRONTEND_DIR / "landing.html"

VIDEO_DIR.mkdir(parents=True, exist_ok=True)
THUMB_DIR.mkdir(parents=True, exist_ok=True)
HLS_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_EXTENSIONS = {".mp4", ".webm", ".mov", ".avi", ".mkv"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="AFLIX Demo API", version="0.1.0", lifespan=lifespan)
app.mount("/media", StaticFiles(directory=str(BASE_DIR / "data")), name="media")
app.mount("/frontend", StaticFiles(directory=str(FRONTEND_DIR)), name="frontend")


@app.get("/", include_in_schema=False)
def home():
    # Serve landing page
    return FileResponse(FRONTEND_LANDING)


@app.get("/watch.html", include_in_schema=False)
def watch_page():
    # Convenience: allow /watch.html?file=... to work
    return FileResponse(FRONTEND_DIR / "watch.html")


@app.get("/browse", include_in_schema=False)
def browse_page():
    # Serve the browse page with hover preview
    return FileResponse(FRONTEND_BROWSE)


@app.get("/index.html", include_in_schema=False)
def index_page():
    # Backward compatibility
    return RedirectResponse(url="/browse")


@app.get("/health")
def health():
    return {"status": "ok"}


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


def generate_thumbnail(filepath: Path) -> bool:
    thumb_path = THUMB_DIR / f"{filepath.stem}.jpg"

    if not FFMPEG_BIN:
        if not os.environ.get("AFLIX_FFMPEG_MISSING_LOGGED"):
            print("[thumb] ffmpeg not found in PATH; thumbnails will be skipped")
            os.environ["AFLIX_FFMPEG_MISSING_LOGGED"] = "1"
        return False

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
            print(f"[thumb] ffmpeg failed (rc={res.returncode}) for {filepath}: {res.stderr}")
            return False
        return thumb_path.exists()
    except Exception as e:
        print(f"[thumb] thumbnail generation error for {filepath}: {e}")
        return False


def generate_hls(filepath: Path) -> Optional[str]:
    """Transcode video into HLS segments at 360p and 720p with a master playlist.

    Returns the relative HLS directory name (e.g. 'myvideo') or None on failure.
    """
    if not FFMPEG_BIN:
        return None

    stem = filepath.stem
    hls_out = HLS_DIR / stem
    hls_out.mkdir(parents=True, exist_ok=True)

    # Define renditions: (name, height, video_bitrate, audio_bitrate)
    renditions = [
        ("360p", 360, "800k", "96k"),
        ("720p", 720, "2500k", "128k"),
    ]

    playlist_entries = []

    for name, height, vbr, abr in renditions:
        rendition_dir = hls_out / name
        rendition_dir.mkdir(parents=True, exist_ok=True)
        playlist_path = rendition_dir / "index.m3u8"
        segment_pattern = str(rendition_dir / "seg_%03d.ts")

        try:
            res = subprocess.run(
                [
                    FFMPEG_BIN,
                    "-y",
                    "-i", str(filepath),
                    "-vf", f"scale=-2:{height}",
                    "-c:v", "libx264",
                    "-preset", "fast",
                    "-b:v", vbr,
                    "-c:a", "aac",
                    "-b:a", abr,
                    "-f", "hls",
                    "-hls_time", "6",
                    "-hls_list_size", "0",
                    "-hls_segment_filename", segment_pattern,
                    str(playlist_path),
                ],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.PIPE,
                text=True,
            )
            if res.returncode != 0:
                print(f"[hls] ffmpeg {name} failed for {filepath}: {res.stderr}")
                continue
            if not playlist_path.exists():
                continue

            # Bandwidth in bits/s (approximate from video + audio bitrate)
            vbr_int = int(vbr.replace("k", "")) * 1000
            abr_int = int(abr.replace("k", "")) * 1000
            bandwidth = vbr_int + abr_int
            playlist_entries.append(
                f"#EXT-X-STREAM-INF:BANDWIDTH={bandwidth},RESOLUTION={height}p,NAME=\"{name}\"\n"
                f"{name}/index.m3u8"
            )
        except Exception as e:
            print(f"[hls] hls generation error for {filepath} ({name}): {e}")
            continue

    if not playlist_entries:
        return None

    # Write master playlist
    master = hls_out / "master.m3u8"
    master.write_text(
        "#EXTM3U\n" + "\n".join(playlist_entries) + "\n",
        encoding="utf-8",
    )

    return stem


@app.post("/api/videos")
def upload_video(
    file: UploadFile = File(...),
    category: str = Form("originals"),
    x_upload_key: str = Header(None),
):
    if UPLOAD_KEY and x_upload_key != UPLOAD_KEY:
        raise HTTPException(status_code=403, detail="Invalid or missing upload key")

    category = (category or "originals").strip().lower()
    if category not in VALID_CATEGORIES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid category. Must be one of: {', '.join(sorted(VALID_CATEGORIES))}",
        )

    # Sanitize filename: strip directory components to prevent path traversal
    safe_name = Path(file.filename).name if file.filename else ""
    if not safe_name:
        raise HTTPException(status_code=400, detail="Invalid filename")

    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type: {ext}. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )

    # Avoid overwriting existing files by adding a numeric suffix
    filepath = VIDEO_DIR / safe_name
    if filepath.exists():
        stem = Path(safe_name).stem
        counter = 1
        while filepath.exists():
            safe_name = f"{stem}_{counter}{ext}"
            filepath = VIDEO_DIR / safe_name
            counter += 1

    # Verify resolved path is still inside VIDEO_DIR
    if not filepath.resolve().is_relative_to(VIDEO_DIR.resolve()):
        raise HTTPException(status_code=400, detail="Invalid filename")

    # Stream file to disk with size limit check
    total_size = 0
    chunk_size = 1024 * 1024  # 1MB chunks
    try:
        with open(filepath, "wb") as buffer:
            while True:
                chunk = file.file.read(chunk_size)
                if not chunk:
                    break
                total_size += len(chunk)
                if total_size > MAX_UPLOAD_BYTES:
                    buffer.close()
                    filepath.unlink(missing_ok=True)
                    max_mb = MAX_UPLOAD_BYTES // (1024 * 1024)
                    raise HTTPException(
                        status_code=413,
                        detail=f"File too large. Maximum size is {max_mb}MB",
                    )
                buffer.write(chunk)
    except HTTPException:
        raise
    except Exception as e:
        filepath.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail=f"Upload failed: {e}")

    thumb_generated = generate_thumbnail(filepath)
    duration = get_video_duration_seconds(filepath)
    hls_stem = generate_hls(filepath)

    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute(
            "INSERT INTO videos (filename, path, category, duration, hls_path) VALUES (?, ?, ?, ?, ?)",
            (safe_name, str(filepath), category, duration, hls_stem),
        )
        conn.commit()
        video_id = cur.lastrowid
    finally:
        conn.close()

    return {
        "id": video_id,
        "filename": safe_name,
        "category": category,
        "duration": duration,
        "url": f"/media/videos/{safe_name}",
        "thumbnail": (f"/media/thumbs/{filepath.stem}.jpg" if thumb_generated else None),
        "hls_url": f"/media/hls/{hls_stem}/master.m3u8" if hls_stem else None,
    }


@app.get("/api/videos")
def list_videos():
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT id, filename, path, category, duration, hls_path, created_at FROM videos ORDER BY id DESC")
        rows = cur.fetchall()
    finally:
        conn.close()

    result = []
    for row in rows:
        thumb_file = THUMB_DIR / f"{Path(row['filename']).stem}.jpg"
        hls_path = row["hls_path"]
        result.append(
            {
                "id": row["id"],
                "filename": row["filename"],
                "category": row["category"],
                "duration": row["duration"],
                "created_at": row["created_at"],
                "url": f"/media/videos/{row['filename']}",
                "thumbnail": f"/media/thumbs/{Path(row['filename']).stem}.jpg" if thumb_file.exists() else None,
                "hls_url": f"/media/hls/{hls_path}/master.m3u8" if hls_path else None,
            }
        )

    return result
