"""Advanced video editing functions using ffmpeg."""

import subprocess
import shutil
import json
from pathlib import Path
from typing import Optional

FFMPEG_BIN = shutil.which("ffmpeg")
FFPROBE_BIN = shutil.which("ffprobe")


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


def get_video_info(input_path: Path) -> dict:
    """Get video metadata using ffprobe."""
    if not FFPROBE_BIN:
        raise RuntimeError("ffprobe is not installed or not in PATH")

    result = subprocess.run(
        [
            FFPROBE_BIN,
            "-v", "quiet",
            "-print_format", "json",
            "-show_format",
            "-show_streams",
            str(input_path),
        ],
        capture_output=True,
        text=True,
    )

    if result.returncode != 0:
        raise RuntimeError(f"ffprobe failed: {result.stderr}")

    data = json.loads(result.stdout)
    video_stream = next(
        (s for s in data.get("streams", []) if s.get("codec_type") == "video"),
        {},
    )
    audio_stream = next(
        (s for s in data.get("streams", []) if s.get("codec_type") == "audio"),
        None,
    )
    fmt = data.get("format", {})

    return {
        "duration": float(fmt.get("duration", 0)),
        "width": int(video_stream.get("width", 0)),
        "height": int(video_stream.get("height", 0)),
        "fps": _parse_fps(video_stream.get("r_frame_rate", "30/1")),
        "codec": video_stream.get("codec_name", ""),
        "has_audio": audio_stream is not None,
        "bitrate": int(fmt.get("bit_rate", 0)),
        "size": int(fmt.get("size", 0)),
    }


def _parse_fps(rate_str: str) -> float:
    """Parse ffprobe frame rate string like '30/1' to float."""
    try:
        parts = rate_str.split("/")
        if len(parts) == 2:
            return round(int(parts[0]) / int(parts[1]), 2)
        return float(rate_str)
    except (ValueError, ZeroDivisionError):
        return 30.0


# ──────────────────────────────────────────
# Basic Editing
# ──────────────────────────────────────────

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
    bg_opacity: float = 0.5,
    animation: str = "none",
) -> Path:
    """Add text overlay with optional background box and animation."""
    _ensure_ffmpeg()

    pos_map = {
        "top": "x=(w-text_w)/2:y=40",
        "center": "x=(w-text_w)/2:y=(h-text_h)/2",
        "bottom": "x=(w-text_w)/2:y=h-text_h-40",
        "top-left": "x=40:y=40",
        "top-right": "x=w-text_w-40:y=40",
        "bottom-left": "x=40:y=h-text_h-40",
        "bottom-right": "x=w-text_w-40:y=h-text_h-40",
    }
    pos_expr = pos_map.get(position, pos_map["bottom"])

    safe_text = text.replace("'", "'\\''").replace(":", "\\:")

    filter_str = (
        f"drawtext=text='{safe_text}'"
        f":fontsize={font_size}"
        f":fontcolor={color}"
        f":{pos_expr}"
        f":borderw=2:bordercolor=black@0.6"
    )

    if bg_opacity > 0:
        box_color = f"black@{bg_opacity}"
        filter_str += f":box=1:boxcolor={box_color}:boxborderw=10"

    if animation == "fade":
        filter_str += ":alpha='if(lt(t,1),t,if(gt(t,duration-1),duration-t,1))'"
    elif animation == "slide-up":
        filter_str += ":y='h-text_h-40-min(40,40*t)'"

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
    transition: str = "none",
    transition_duration: float = 0.5,
) -> Path:
    """Concatenate videos with optional crossfade transition."""
    _ensure_ffmpeg()

    if len(input_paths) < 2:
        raise ValueError("Need at least 2 videos to concatenate")

    if transition == "crossfade":
        return _concat_with_crossfade(input_paths, output_dir, transition_duration)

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

    list_path.unlink(missing_ok=True)

    if result.returncode != 0:
        raise RuntimeError(f"Concat failed: {result.stderr}")

    return output_path


def _concat_with_crossfade(
    input_paths: list[Path],
    output_dir: Path,
    duration: float = 0.5,
) -> Path:
    """Concatenate videos with crossfade transitions using xfade filter."""
    _ensure_ffmpeg()

    inputs = []
    for p in input_paths:
        inputs.extend(["-i", str(p)])

    durations = []
    for p in input_paths:
        try:
            info = get_video_info(p)
            durations.append(info["duration"])
        except Exception:
            durations.append(5.0)

    n = len(input_paths)
    if n == 2:
        offset = max(0, durations[0] - duration)
        filter_complex = (
            f"[0:v][1:v]xfade=transition=fade:duration={duration}:offset={offset}[v];"
            f"[0:a][1:a]acrossfade=d={duration}[a]"
        )
        map_args = ["-map", "[v]", "-map", "[a]"]
    else:
        parts_v = []
        parts_a = []
        accumulated_offset = 0
        prev_v = "[0:v]"
        prev_a = "[0:a]"
        for i in range(1, n):
            accumulated_offset += durations[i - 1] - duration
            out_v = "[v]" if i == n - 1 else f"[xv{i}]"
            out_a = "[a]" if i == n - 1 else f"[xa{i}]"
            parts_v.append(
                f"{prev_v}[{i}:v]xfade=transition=fade:duration={duration}:offset={max(0, accumulated_offset)}{out_v}"
            )
            parts_a.append(
                f"{prev_a}[{i}:a]acrossfade=d={duration}{out_a}"
            )
            prev_v = out_v if i < n - 1 else "[v]"
            prev_a = out_a if i < n - 1 else "[a]"

        filter_complex = ";".join(parts_v + parts_a)
        map_args = ["-map", "[v]", "-map", "[a]"]

    stem = f"{input_paths[0].stem}_xfade"
    output_path = _unique_filename(output_dir, stem, ".mp4")

    cmd = [FFMPEG_BIN, "-y"] + inputs + [
        "-filter_complex", filter_complex,
    ] + map_args + [
        "-c:v", "libx264", "-preset", "fast",
        "-c:a", "aac",
        str(output_path),
    ]

    result = subprocess.run(
        cmd,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
    )

    if result.returncode != 0:
        return concat_videos(input_paths, output_dir, transition="none")

    return output_path


# ──────────────────────────────────────────
# Speed Control
# ──────────────────────────────────────────

def change_speed(
    input_path: Path,
    output_dir: Path,
    speed: float,
) -> Path:
    """Change video playback speed. speed=0.5 for slow-mo, 2.0 for fast-forward."""
    _ensure_ffmpeg()

    if speed <= 0 or speed > 10:
        raise ValueError("Speed must be between 0.01 and 10")

    pts_factor = 1.0 / speed
    vf = f"setpts={pts_factor}*PTS"
    af = _build_atempo_chain(speed)

    stem = f"{input_path.stem}_speed{speed:.1f}x"
    output_path = _unique_filename(output_dir, stem, input_path.suffix)

    result = subprocess.run(
        [
            FFMPEG_BIN, "-y",
            "-i", str(input_path),
            "-vf", vf,
            "-af", af,
            "-c:v", "libx264", "-preset", "fast",
            "-c:a", "aac",
            str(output_path),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
    )

    if result.returncode != 0:
        raise RuntimeError(f"Speed change failed: {result.stderr}")

    return output_path


def _build_atempo_chain(speed: float) -> str:
    """Build chained atempo filters for speeds outside 0.5-2.0 range."""
    parts = []
    remaining = speed
    while remaining < 0.5 or remaining > 2.0:
        if remaining < 0.5:
            parts.append("atempo=0.5")
            remaining /= 0.5
        else:
            parts.append("atempo=2.0")
            remaining /= 2.0
    parts.append(f"atempo={remaining:.4f}")
    return ",".join(parts)


# ──────────────────────────────────────────
# Color Grading & Correction
# ──────────────────────────────────────────

def color_adjust(
    input_path: Path,
    output_dir: Path,
    brightness: float = 0.0,
    contrast: float = 1.0,
    saturation: float = 1.0,
    gamma: float = 1.0,
    temperature: float = 0.0,
) -> Path:
    """Adjust color grading: brightness (-1~1), contrast (0~3), saturation (0~3), gamma (0.1~10), temperature (-1~1)."""
    _ensure_ffmpeg()

    filters = []

    eq_parts = []
    if brightness != 0.0:
        eq_parts.append(f"brightness={brightness}")
    if contrast != 1.0:
        eq_parts.append(f"contrast={contrast}")
    if saturation != 1.0:
        eq_parts.append(f"saturation={saturation}")
    if gamma != 1.0:
        eq_parts.append(f"gamma={gamma}")

    if eq_parts:
        filters.append("eq=" + ":".join(eq_parts))

    if temperature != 0.0:
        r_shift = max(-1, min(1, temperature * 0.3))
        b_shift = max(-1, min(1, -temperature * 0.3))
        filters.append(f"colorbalance=rs={r_shift}:gs=0:bs={b_shift}:rm={r_shift}:gm=0:bm={b_shift}")

    if not filters:
        raise ValueError("No color adjustments specified")

    vf = ",".join(filters)
    stem = f"{input_path.stem}_color"
    output_path = _unique_filename(output_dir, stem, input_path.suffix)

    result = subprocess.run(
        [
            FFMPEG_BIN, "-y",
            "-i", str(input_path),
            "-vf", vf,
            "-c:v", "libx264", "-preset", "fast",
            "-c:a", "copy",
            str(output_path),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
    )

    if result.returncode != 0:
        raise RuntimeError(f"Color adjust failed: {result.stderr}")

    return output_path


# ──────────────────────────────────────────
# Video Filters / Presets
# ──────────────────────────────────────────

_FILTER_PRESETS = {
    "grayscale": "hue=s=0",
    "sepia": "colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131",
    "vintage": "curves=vintage",
    "negative": "negate",
    "sharpen": "unsharp=5:5:1.5:5:5:0.0",
    "blur": "boxblur=4:1",
    "vignette": "vignette=PI/4",
    "warm": "colorbalance=rs=0.15:gs=0.05:bs=-0.15:rm=0.1:gm=0.02:bm=-0.1",
    "cool": "colorbalance=rs=-0.15:gs=0.0:bs=0.2:rm=-0.1:gm=0.0:bm=0.15",
    "noir": "hue=s=0,curves=m='0/0 0.25/0.1 0.5/0.4 0.75/0.8 1/1'",
    "cinematic": "colorbalance=rs=0.05:gs=-0.03:bs=0.08:rm=0.02:gm=-0.02:bm=0.05,eq=contrast=1.1:saturation=0.85:gamma=0.95,vignette=PI/5",
    "dreamy": "gblur=sigma=1.5,eq=brightness=0.06:saturation=1.2:gamma=0.9",
    "high-contrast": "eq=contrast=1.5:brightness=0.03:saturation=1.1",
    "faded": "curves=m='0/0.05 0.5/0.55 1/0.9',eq=saturation=0.7",
}


def apply_filter_preset(
    input_path: Path,
    output_dir: Path,
    preset: str,
) -> Path:
    """Apply a named filter preset to the video."""
    _ensure_ffmpeg()

    if preset not in _FILTER_PRESETS:
        raise ValueError(f"Unknown preset: {preset}. Available: {list(_FILTER_PRESETS.keys())}")

    vf = _FILTER_PRESETS[preset]
    stem = f"{input_path.stem}_{preset}"
    output_path = _unique_filename(output_dir, stem, input_path.suffix)

    result = subprocess.run(
        [
            FFMPEG_BIN, "-y",
            "-i", str(input_path),
            "-vf", vf,
            "-c:v", "libx264", "-preset", "fast",
            "-c:a", "copy",
            str(output_path),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
    )

    if result.returncode != 0:
        raise RuntimeError(f"Filter preset '{preset}' failed: {result.stderr}")

    return output_path


def get_available_presets() -> dict[str, str]:
    """Return available filter preset names and their descriptions."""
    return {
        "grayscale": "흑백",
        "sepia": "세피아 (빈티지 갈색톤)",
        "vintage": "빈티지 커브",
        "negative": "네거티브 (반전)",
        "sharpen": "선명하게",
        "blur": "블러 (흐릿하게)",
        "vignette": "비네팅 (가장자리 어둡게)",
        "warm": "따뜻한 톤",
        "cool": "차가운 톤",
        "noir": "느와르 (고대비 흑백)",
        "cinematic": "시네마틱",
        "dreamy": "몽환적",
        "high-contrast": "고대비",
        "faded": "바랜 필름",
    }


# ──────────────────────────────────────────
# Fade In / Out
# ──────────────────────────────────────────

def add_fade(
    input_path: Path,
    output_dir: Path,
    fade_in: float = 0.0,
    fade_out: float = 0.0,
    fade_color: str = "black",
) -> Path:
    """Add fade in/out effect. Duration in seconds."""
    _ensure_ffmpeg()

    if fade_in <= 0 and fade_out <= 0:
        raise ValueError("Specify at least one of fade_in or fade_out duration")

    info = get_video_info(input_path)
    total_dur = info["duration"]

    vf_parts = []
    af_parts = []

    if fade_in > 0:
        vf_parts.append(f"fade=t=in:st=0:d={fade_in}:color={fade_color}")
        af_parts.append(f"afade=t=in:st=0:d={fade_in}")

    if fade_out > 0:
        fade_out_start = max(0, total_dur - fade_out)
        vf_parts.append(f"fade=t=out:st={fade_out_start}:d={fade_out}:color={fade_color}")
        af_parts.append(f"afade=t=out:st={fade_out_start}:d={fade_out}")

    vf = ",".join(vf_parts)
    af = ",".join(af_parts) if af_parts else None

    stem = f"{input_path.stem}_fade"
    output_path = _unique_filename(output_dir, stem, input_path.suffix)

    cmd = [
        FFMPEG_BIN, "-y",
        "-i", str(input_path),
        "-vf", vf,
    ]
    if af:
        cmd.extend(["-af", af])
    cmd.extend([
        "-c:v", "libx264", "-preset", "fast",
        "-c:a", "aac",
        str(output_path),
    ])

    result = subprocess.run(
        cmd,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
    )

    if result.returncode != 0:
        raise RuntimeError(f"Fade failed: {result.stderr}")

    return output_path


# ──────────────────────────────────────────
# Transform: Crop, Resize, Rotate, Flip
# ──────────────────────────────────────────

def crop_video(
    input_path: Path,
    output_dir: Path,
    x: int,
    y: int,
    width: int,
    height: int,
) -> Path:
    """Crop video to specified region."""
    _ensure_ffmpeg()

    vf = f"crop={width}:{height}:{x}:{y}"
    stem = f"{input_path.stem}_crop"
    output_path = _unique_filename(output_dir, stem, input_path.suffix)

    result = subprocess.run(
        [
            FFMPEG_BIN, "-y",
            "-i", str(input_path),
            "-vf", vf,
            "-c:v", "libx264", "-preset", "fast",
            "-c:a", "copy",
            str(output_path),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
    )

    if result.returncode != 0:
        raise RuntimeError(f"Crop failed: {result.stderr}")

    return output_path


def resize_video(
    input_path: Path,
    output_dir: Path,
    width: int,
    height: int,
) -> Path:
    """Resize video to specified dimensions (maintains aspect ratio if -1 used)."""
    _ensure_ffmpeg()

    w = width if width == -1 else (width // 2) * 2
    h = height if height == -1 else (height // 2) * 2

    vf = f"scale={w}:{h}"
    stem = f"{input_path.stem}_resize"
    output_path = _unique_filename(output_dir, stem, input_path.suffix)

    result = subprocess.run(
        [
            FFMPEG_BIN, "-y",
            "-i", str(input_path),
            "-vf", vf,
            "-c:v", "libx264", "-preset", "fast",
            "-c:a", "copy",
            str(output_path),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
    )

    if result.returncode != 0:
        raise RuntimeError(f"Resize failed: {result.stderr}")

    return output_path


def transform_video(
    input_path: Path,
    output_dir: Path,
    rotate: int = 0,
    flip_h: bool = False,
    flip_v: bool = False,
) -> Path:
    """Rotate and/or flip video. Rotate: 0, 90, 180, 270 degrees."""
    _ensure_ffmpeg()

    vf_parts = []

    if rotate == 90:
        vf_parts.append("transpose=1")
    elif rotate == 180:
        vf_parts.append("transpose=1,transpose=1")
    elif rotate == 270:
        vf_parts.append("transpose=2")

    if flip_h:
        vf_parts.append("hflip")
    if flip_v:
        vf_parts.append("vflip")

    if not vf_parts:
        raise ValueError("No transform specified")

    vf = ",".join(vf_parts)
    stem = f"{input_path.stem}_transform"
    output_path = _unique_filename(output_dir, stem, input_path.suffix)

    result = subprocess.run(
        [
            FFMPEG_BIN, "-y",
            "-i", str(input_path),
            "-vf", vf,
            "-c:v", "libx264", "-preset", "fast",
            "-c:a", "copy",
            str(output_path),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
    )

    if result.returncode != 0:
        raise RuntimeError(f"Transform failed: {result.stderr}")

    return output_path


# ──────────────────────────────────────────
# Audio Controls
# ──────────────────────────────────────────

def adjust_audio(
    input_path: Path,
    output_dir: Path,
    volume: float = 1.0,
    mute: bool = False,
    fade_in: float = 0.0,
    fade_out: float = 0.0,
) -> Path:
    """Adjust audio: volume (0.0~5.0), mute, fade in/out."""
    _ensure_ffmpeg()

    stem = f"{input_path.stem}_audio"
    output_path = _unique_filename(output_dir, stem, input_path.suffix)

    if mute:
        result = subprocess.run(
            [
                FFMPEG_BIN, "-y",
                "-i", str(input_path),
                "-an",
                "-c:v", "copy",
                str(output_path),
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
            text=True,
        )
    else:
        af_parts = []
        if volume != 1.0:
            af_parts.append(f"volume={volume}")
        if fade_in > 0:
            af_parts.append(f"afade=t=in:st=0:d={fade_in}")
        if fade_out > 0:
            info = get_video_info(input_path)
            fade_out_start = max(0, info["duration"] - fade_out)
            af_parts.append(f"afade=t=out:st={fade_out_start}:d={fade_out}")

        if not af_parts:
            raise ValueError("No audio adjustment specified")

        af = ",".join(af_parts)
        result = subprocess.run(
            [
                FFMPEG_BIN, "-y",
                "-i", str(input_path),
                "-af", af,
                "-c:v", "copy",
                "-c:a", "aac",
                str(output_path),
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
            text=True,
        )

    if result.returncode != 0:
        raise RuntimeError(f"Audio adjust failed: {result.stderr}")

    return output_path


# ──────────────────────────────────────────
# Reverse Video
# ──────────────────────────────────────────

def reverse_video(
    input_path: Path,
    output_dir: Path,
    include_audio: bool = False,
) -> Path:
    """Reverse video playback. Audio can optionally be reversed too."""
    _ensure_ffmpeg()

    stem = f"{input_path.stem}_reverse"
    output_path = _unique_filename(output_dir, stem, input_path.suffix)

    cmd = [
        FFMPEG_BIN, "-y",
        "-i", str(input_path),
        "-vf", "reverse",
    ]

    if include_audio:
        cmd.extend(["-af", "areverse"])
    else:
        cmd.append("-an")

    cmd.extend([
        "-c:v", "libx264", "-preset", "fast",
        str(output_path),
    ])

    result = subprocess.run(
        cmd,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
    )

    if result.returncode != 0:
        raise RuntimeError(f"Reverse failed: {result.stderr}")

    return output_path


# ──────────────────────────────────────────
# Boomerang Effect
# ──────────────────────────────────────────

def boomerang_video(
    input_path: Path,
    output_dir: Path,
) -> Path:
    """Create a boomerang (forward + reverse) loop."""
    _ensure_ffmpeg()

    stem = f"{input_path.stem}_boomerang"
    output_path = _unique_filename(output_dir, stem, input_path.suffix)

    filter_complex = (
        "[0:v]split[fwd][rev];"
        "[rev]reverse[rvid];"
        "[fwd][rvid]concat=n=2:v=1:a=0[v]"
    )

    result = subprocess.run(
        [
            FFMPEG_BIN, "-y",
            "-i", str(input_path),
            "-filter_complex", filter_complex,
            "-map", "[v]",
            "-an",
            "-c:v", "libx264", "-preset", "fast",
            str(output_path),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
    )

    if result.returncode != 0:
        raise RuntimeError(f"Boomerang failed: {result.stderr}")

    return output_path


# ──────────────────────────────────────────
# Multi-edit Pipeline
# ──────────────────────────────────────────

def apply_edit_pipeline(
    input_path: Path,
    output_dir: Path,
    operations: list[dict],
) -> Path:
    """
    Apply multiple editing operations sequentially.
    Each operation is a dict with 'type' and relevant params.
    """
    current_path = input_path
    last_was_temp = False

    for op in operations:
        op_type = op.get("type")
        prev_path = current_path

        if op_type == "trim":
            current_path = trim_video(current_path, output_dir, op["start"], op["end"])
        elif op_type == "speed":
            current_path = change_speed(current_path, output_dir, op["speed"])
        elif op_type == "color":
            current_path = color_adjust(
                current_path, output_dir,
                brightness=op.get("brightness", 0.0),
                contrast=op.get("contrast", 1.0),
                saturation=op.get("saturation", 1.0),
                gamma=op.get("gamma", 1.0),
                temperature=op.get("temperature", 0.0),
            )
        elif op_type == "filter":
            current_path = apply_filter_preset(current_path, output_dir, op["preset"])
        elif op_type == "fade":
            current_path = add_fade(
                current_path, output_dir,
                fade_in=op.get("fade_in", 0.0),
                fade_out=op.get("fade_out", 0.0),
            )
        elif op_type == "text":
            current_path = add_text_overlay(
                current_path, output_dir,
                text=op["text"],
                position=op.get("position", "bottom"),
                font_size=op.get("font_size", 48),
                color=op.get("color", "white"),
                start=op.get("start"),
                end=op.get("end"),
                bg_opacity=op.get("bg_opacity", 0.5),
                animation=op.get("animation", "none"),
            )
        elif op_type == "transform":
            current_path = transform_video(
                current_path, output_dir,
                rotate=op.get("rotate", 0),
                flip_h=op.get("flip_h", False),
                flip_v=op.get("flip_v", False),
            )
        elif op_type == "audio":
            current_path = adjust_audio(
                current_path, output_dir,
                volume=op.get("volume", 1.0),
                mute=op.get("mute", False),
                fade_in=op.get("fade_in", 0.0),
                fade_out=op.get("fade_out", 0.0),
            )
        elif op_type == "reverse":
            current_path = reverse_video(current_path, output_dir, include_audio=op.get("include_audio", False))
        elif op_type == "boomerang":
            current_path = boomerang_video(current_path, output_dir)
        else:
            raise ValueError(f"Unknown operation type: {op_type}")

        if last_was_temp and prev_path != input_path and prev_path.exists():
            prev_path.unlink(missing_ok=True)

        last_was_temp = True

    return current_path
