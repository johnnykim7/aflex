"""Video editing functions using ffmpeg."""

import subprocess
import shutil
from pathlib import Path
from typing import Optional

FFMPEG_BIN = shutil.which("ffmpeg")


def _ensure_ffmpeg():
    if not FFMPEG_BIN:
        raise RuntimeError("ffmpeg is not installed or not in PATH")


def _unique_filename(directory: Path, stem: str, ext: str) -> Path:
    """Generate a unique filename in the given directory."""
    path = directory / f"{stem}{ext}"
    counter = 1
    while path.exists():
        path = directory / f"{stem}_{counter}{ext}"
        counter += 1
    return path


def trim_video(
    input_path: Path,
    output_dir: Path,
    start: float,
    end: float,
) -> Path:
    """Trim a video from start to end (in seconds)."""
    _ensure_ffmpeg()

    duration = end - start
    if duration <= 0:
        raise ValueError("End time must be after start time")

    stem = f"{input_path.stem}_trim"
    output_path = _unique_filename(output_dir, stem, input_path.suffix)

    result = subprocess.run(
        [
            FFMPEG_BIN,
            "-y",
            "-i", str(input_path),
            "-ss", str(start),
            "-t", str(duration),
            "-c:v", "libx264",
            "-preset", "fast",
            "-c:a", "aac",
            str(output_path),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
    )

    if result.returncode != 0:
        raise RuntimeError(f"Trim failed: {result.stderr}")

    return output_path


def add_text_overlay(
    input_path: Path,
    output_dir: Path,
    text: str,
    position: str = "bottom",
    font_size: int = 48,
    color: str = "white",
    start: Optional[float] = None,
    end: Optional[float] = None,
) -> Path:
    """Add text overlay to video using ffmpeg drawtext filter."""
    _ensure_ffmpeg()

    # Position mapping for drawtext
    pos_map = {
        "top": "x=(w-text_w)/2:y=40",
        "center": "x=(w-text_w)/2:y=(h-text_h)/2",
        "bottom": "x=(w-text_w)/2:y=h-text_h-40",
    }
    pos_expr = pos_map.get(position, pos_map["bottom"])

    # Escape special characters for drawtext
    safe_text = text.replace("'", "'\\''").replace(":", "\\:")

    filter_str = (
        f"drawtext=text='{safe_text}'"
        f":fontsize={font_size}"
        f":fontcolor={color}"
        f":{pos_expr}"
        f":borderw=2:bordercolor=black@0.6"
    )

    if start is not None:
        filter_str += f":enable='between(t,{start},{end or 9999})'"

    stem = f"{input_path.stem}_overlay"
    output_path = _unique_filename(output_dir, stem, input_path.suffix)

    result = subprocess.run(
        [
            FFMPEG_BIN,
            "-y",
            "-i", str(input_path),
            "-vf", filter_str,
            "-c:v", "libx264",
            "-preset", "fast",
            "-c:a", "aac",
            str(output_path),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
    )

    if result.returncode != 0:
        raise RuntimeError(f"Overlay failed: {result.stderr}")

    return output_path


def concat_videos(
    input_paths: list[Path],
    output_dir: Path,
) -> Path:
    """Concatenate multiple videos into one using ffmpeg concat demuxer."""
    _ensure_ffmpeg()

    if len(input_paths) < 2:
        raise ValueError("Need at least 2 videos to concatenate")

    # Create concat list file
    list_path = output_dir / "_concat_list.txt"
    with open(list_path, "w") as f:
        for p in input_paths:
            f.write(f"file '{p}'\n")

    stem = f"{input_paths[0].stem}_concat"
    ext = input_paths[0].suffix
    output_path = _unique_filename(output_dir, stem, ext)

    result = subprocess.run(
        [
            FFMPEG_BIN,
            "-y",
            "-f", "concat",
            "-safe", "0",
            "-i", str(list_path),
            "-c:v", "libx264",
            "-preset", "fast",
            "-c:a", "aac",
            str(output_path),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
    )

    # Cleanup concat list
    list_path.unlink(missing_ok=True)

    if result.returncode != 0:
        raise RuntimeError(f"Concat failed: {result.stderr}")

    return output_path
