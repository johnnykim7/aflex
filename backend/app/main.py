from contextlib import asynccontextmanager

from fastapi import FastAPI, UploadFile, File, Form, Header, HTTPException
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from pathlib import Path
import shutil
import os
import subprocess
from typing import Optional

from backend.app.db import get_conn, init_db
from backend.app.runway import generate_video, get_task_status, download_output
from backend.app.editing import (
    trim_video, add_text_overlay, concat_videos,
    change_speed, color_adjust, apply_filter_preset, get_available_presets,
    add_fade, crop_video, resize_video, transform_video,
    adjust_audio, reverse_video, boomerang_video,
    apply_edit_pipeline, get_video_info,
)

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

# React frontend (built with Vite)
REACT_DIR = BASE_DIR / "frontend-react" / "dist"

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

# Serve React build if available, otherwise fall back to legacy HTML frontend
if REACT_DIR.exists():
    app.mount("/assets", StaticFiles(directory=str(REACT_DIR / "assets")), name="react-assets")

app.mount("/frontend", StaticFiles(directory=str(FRONTEND_DIR)), name="frontend")


def _serve_react_or_legacy(legacy_file: Path):
    """Serve React index.html if build exists, otherwise legacy HTML."""
    react_index = REACT_DIR / "index.html"
    if react_index.exists():
        return FileResponse(react_index)
    return FileResponse(legacy_file)


@app.get("/", include_in_schema=False)
def home():
    return _serve_react_or_legacy(FRONTEND_LANDING)


@app.get("/watch", include_in_schema=False)
def watch_react():
    """React watch route"""
    return _serve_react_or_legacy(FRONTEND_LANDING)


@app.get("/watch.html", include_in_schema=False)
def watch_page():
    return FileResponse(FRONTEND_DIR / "watch.html")


@app.get("/browse", include_in_schema=False)
def browse_page():
    return _serve_react_or_legacy(FRONTEND_BROWSE)


@app.get("/upload", include_in_schema=False)
def upload_page():
    return _serve_react_or_legacy(FRONTEND_DIR / "upload.html")


@app.get("/studio", include_in_schema=False)
def studio_page():
    return _serve_react_or_legacy(FRONTEND_LANDING)


@app.get("/index.html", include_in_schema=False)
def index_page():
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


# ──────────────────────────────────────────
# Runway AI Video Generation API
# ──────────────────────────────────────────

class RunwayGenerateRequest(BaseModel):
    prompt: str
    image_url: Optional[str] = None
    duration: int = 5
    ratio: str = "16:9"


@app.post("/api/runway/generate")
def runway_generate(req: RunwayGenerateRequest):
    try:
        task = generate_video(
            prompt=req.prompt,
            image_url=req.image_url,
            duration=req.duration,
            ratio=req.ratio,
        )
        return {
            "id": task.get("id", ""),
            "status": task.get("status", "PENDING"),
        }
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/runway/status/{task_id}")
def runway_status(task_id: str):
    try:
        status = get_task_status(task_id)
        return {
            "id": status.get("id", task_id),
            "status": status.get("status", "PENDING"),
            "output": status.get("output"),
            "failure": status.get("failure"),
            "progress": status.get("progress"),
        }
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/runway/download/{task_id}")
def runway_download(task_id: str):
    try:
        status = get_task_status(task_id)
        if status.get("status") != "SUCCEEDED":
            raise HTTPException(status_code=400, detail="Task not completed yet")

        output_urls = status.get("output", [])
        if not output_urls:
            raise HTTPException(status_code=400, detail="No output available")

        output_url = output_urls[0]
        filename = f"runway_{task_id}.mp4"
        dest_path = VIDEO_DIR / filename

        # Avoid overwriting
        if dest_path.exists():
            counter = 1
            while dest_path.exists():
                filename = f"runway_{task_id}_{counter}.mp4"
                dest_path = VIDEO_DIR / filename
                counter += 1

        download_output(output_url, str(dest_path))

        # Generate thumbnail
        generate_thumbnail(dest_path)

        return {"filename": filename, "path": str(dest_path)}
    except HTTPException:
        raise
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))


# ──────────────────────────────────────────
# Video Editing API
# ──────────────────────────────────────────

class TrimRequest(BaseModel):
    filename: str
    start: float
    end: float


class OverlayRequest(BaseModel):
    filename: str
    text: str
    position: str = "bottom"
    font_size: int = 48
    color: str = "white"
    start: Optional[float] = None
    end: Optional[float] = None


class ConcatRequest(BaseModel):
    filenames: list[str]


class SpeedRequest(BaseModel):
    filename: str
    speed: float


class ColorRequest(BaseModel):
    filename: str
    brightness: float = 0.0
    contrast: float = 1.0
    saturation: float = 1.0
    gamma: float = 1.0
    temperature: float = 0.0


class FilterPresetRequest(BaseModel):
    filename: str
    preset: str


class FadeRequest(BaseModel):
    filename: str
    fade_in: float = 0.0
    fade_out: float = 0.0
    fade_color: str = "black"


class CropRequest(BaseModel):
    filename: str
    x: int
    y: int
    width: int
    height: int


class ResizeRequest(BaseModel):
    filename: str
    width: int
    height: int


class TransformRequest(BaseModel):
    filename: str
    rotate: int = 0
    flip_h: bool = False
    flip_v: bool = False


class AudioRequest(BaseModel):
    filename: str
    volume: float = 1.0
    mute: bool = False
    fade_in: float = 0.0
    fade_out: float = 0.0


class ReverseRequest(BaseModel):
    filename: str
    include_audio: bool = False


class BoomerangRequest(BaseModel):
    filename: str


class PipelineRequest(BaseModel):
    filename: str
    operations: list[dict]


class PublishRequest(BaseModel):
    filename: str


def _validate_video_filename(filename: str) -> Path:
    """Validate a filename refers to a real video in VIDEO_DIR."""
    safe_name = Path(filename).name
    if not safe_name:
        raise HTTPException(status_code=400, detail="Invalid filename")
    filepath = VIDEO_DIR / safe_name
    if not filepath.exists():
        raise HTTPException(status_code=404, detail=f"Video not found: {safe_name}")
    if not filepath.resolve().is_relative_to(VIDEO_DIR.resolve()):
        raise HTTPException(status_code=400, detail="Invalid filename")
    return filepath


@app.post("/api/edit/trim")
def api_trim(req: TrimRequest):
    filepath = _validate_video_filename(req.filename)
    try:
        result = trim_video(filepath, VIDEO_DIR, req.start, req.end)
        generate_thumbnail(result)
        return {"filename": result.name}
    except (RuntimeError, ValueError) as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/edit/overlay")
def api_overlay(req: OverlayRequest):
    filepath = _validate_video_filename(req.filename)
    try:
        result = add_text_overlay(
            filepath, VIDEO_DIR,
            text=req.text,
            position=req.position,
            font_size=req.font_size,
            color=req.color,
            start=req.start,
            end=req.end,
        )
        generate_thumbnail(result)
        return {"filename": result.name}
    except (RuntimeError, ValueError) as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/edit/concat")
def api_concat(req: ConcatRequest):
    paths = [_validate_video_filename(f) for f in req.filenames]
    try:
        result = concat_videos(paths, VIDEO_DIR)
        generate_thumbnail(result)
        return {"filename": result.name}
    except (RuntimeError, ValueError) as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/edit/video-info/{filename}")
def api_video_info(filename: str):
    filepath = _validate_video_filename(filename)
    try:
        info = get_video_info(filepath)
        return info
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/edit/speed")
def api_speed(req: SpeedRequest):
    filepath = _validate_video_filename(req.filename)
    try:
        result = change_speed(filepath, VIDEO_DIR, req.speed)
        generate_thumbnail(result)
        return {"filename": result.name}
    except (RuntimeError, ValueError) as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/edit/color")
def api_color(req: ColorRequest):
    filepath = _validate_video_filename(req.filename)
    try:
        result = color_adjust(
            filepath, VIDEO_DIR,
            brightness=req.brightness,
            contrast=req.contrast,
            saturation=req.saturation,
            gamma=req.gamma,
            temperature=req.temperature,
        )
        generate_thumbnail(result)
        return {"filename": result.name}
    except (RuntimeError, ValueError) as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/edit/filter")
def api_filter(req: FilterPresetRequest):
    filepath = _validate_video_filename(req.filename)
    try:
        result = apply_filter_preset(filepath, VIDEO_DIR, req.preset)
        generate_thumbnail(result)
        return {"filename": result.name}
    except (RuntimeError, ValueError) as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/edit/filter-presets")
def api_filter_presets():
    return get_available_presets()


@app.post("/api/edit/fade")
def api_fade(req: FadeRequest):
    filepath = _validate_video_filename(req.filename)
    try:
        result = add_fade(filepath, VIDEO_DIR, fade_in=req.fade_in, fade_out=req.fade_out, fade_color=req.fade_color)
        generate_thumbnail(result)
        return {"filename": result.name}
    except (RuntimeError, ValueError) as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/edit/crop")
def api_crop(req: CropRequest):
    filepath = _validate_video_filename(req.filename)
    try:
        result = crop_video(filepath, VIDEO_DIR, req.x, req.y, req.width, req.height)
        generate_thumbnail(result)
        return {"filename": result.name}
    except (RuntimeError, ValueError) as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/edit/resize")
def api_resize(req: ResizeRequest):
    filepath = _validate_video_filename(req.filename)
    try:
        result = resize_video(filepath, VIDEO_DIR, req.width, req.height)
        generate_thumbnail(result)
        return {"filename": result.name}
    except (RuntimeError, ValueError) as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/edit/transform")
def api_transform(req: TransformRequest):
    filepath = _validate_video_filename(req.filename)
    try:
        result = transform_video(filepath, VIDEO_DIR, rotate=req.rotate, flip_h=req.flip_h, flip_v=req.flip_v)
        generate_thumbnail(result)
        return {"filename": result.name}
    except (RuntimeError, ValueError) as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/edit/audio")
def api_audio(req: AudioRequest):
    filepath = _validate_video_filename(req.filename)
    try:
        result = adjust_audio(filepath, VIDEO_DIR, volume=req.volume, mute=req.mute, fade_in=req.fade_in, fade_out=req.fade_out)
        generate_thumbnail(result)
        return {"filename": result.name}
    except (RuntimeError, ValueError) as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/edit/reverse")
def api_reverse(req: ReverseRequest):
    filepath = _validate_video_filename(req.filename)
    try:
        result = reverse_video(filepath, VIDEO_DIR, include_audio=req.include_audio)
        generate_thumbnail(result)
        return {"filename": result.name}
    except (RuntimeError, ValueError) as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/edit/boomerang")
def api_boomerang(req: BoomerangRequest):
    filepath = _validate_video_filename(req.filename)
    try:
        result = boomerang_video(filepath, VIDEO_DIR)
        generate_thumbnail(result)
        return {"filename": result.name}
    except (RuntimeError, ValueError) as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/edit/pipeline")
def api_pipeline(req: PipelineRequest):
    filepath = _validate_video_filename(req.filename)
    try:
        result = apply_edit_pipeline(filepath, VIDEO_DIR, req.operations)
        generate_thumbnail(result)
        return {"filename": result.name}
    except (RuntimeError, ValueError) as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/edit/publish")
def api_publish(req: PublishRequest):
    """Publish a video to the CREATIVE category — creates DB record + HLS conversion."""
    filepath = _validate_video_filename(req.filename)

    duration = get_video_duration_seconds(filepath)
    thumb_generated = generate_thumbnail(filepath)
    hls_stem = generate_hls(filepath)

    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute(
            "INSERT INTO videos (filename, path, category, duration, hls_path) VALUES (?, ?, ?, ?, ?)",
            (filepath.name, str(filepath), "creative", duration, hls_stem),
        )
        conn.commit()
        video_id = cur.lastrowid
    finally:
        conn.close()

    return {
        "id": video_id,
        "filename": filepath.name,
        "category": "creative",
        "duration": duration,
        "url": f"/media/videos/{filepath.name}",
        "thumbnail": f"/media/thumbs/{filepath.stem}.jpg" if thumb_generated else None,
        "hls_url": f"/media/hls/{hls_stem}/master.m3u8" if hls_stem else None,
    }
