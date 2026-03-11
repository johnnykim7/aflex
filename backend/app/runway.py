"""Runway API integration (Gen-4.5 / Gen-3 Alpha Turbo)."""

import os
import httpx
from typing import Optional

RUNWAY_API_KEY = os.environ.get("RUNWAY_API_KEY", "")
RUNWAY_BASE_URL = "https://api.dev.runwayml.com/v1"
RUNWAY_API_VERSION = "2024-11-06"

# Model defaults — gen4.5 uses pixel ratios, gen3a_turbo uses aspect ratios
RUNWAY_MODEL = os.environ.get("RUNWAY_MODEL", "gen4.5")

# Ratio mapping: user-friendly -> model-specific format
_RATIO_MAP_GEN4 = {
    "16:9": "1280:720",
    "9:16": "720:1280",
    "1:1": "1280:720",  # gen4.5 only supports 1280:720 or 720:1280
    "1280:720": "1280:720",
    "720:1280": "720:1280",
}


def _headers() -> dict:
    return {
        "Authorization": f"Bearer {RUNWAY_API_KEY}",
        "X-Runway-Version": RUNWAY_API_VERSION,
        "Content-Type": "application/json",
    }


def _resolve_ratio(ratio: str, model: str) -> str:
    """Convert user-friendly ratio to model-specific format."""
    if model.startswith("gen4"):
        return _RATIO_MAP_GEN4.get(ratio, "1280:720")
    return ratio  # gen3a_turbo uses 16:9 style


def generate_video(
    prompt: str,
    image_url: Optional[str] = None,
    duration: int = 5,
    ratio: str = "16:9",
) -> dict:
    """Start a video generation task on Runway.

    Returns the task dict with 'id' and 'status'.
    """
    if not RUNWAY_API_KEY:
        raise RuntimeError("RUNWAY_API_KEY is not set")

    model = RUNWAY_MODEL
    resolved_ratio = _resolve_ratio(ratio, model)

    payload = {
        "model": model,
        "promptText": prompt,
        "duration": duration,
        "ratio": resolved_ratio,
        "watermark": False,
    }

    if image_url:
        payload["promptImage"] = image_url

    with httpx.Client(timeout=30) as client:
        resp = client.post(
            f"{RUNWAY_BASE_URL}/image_to_video" if image_url else f"{RUNWAY_BASE_URL}/text_to_video",
            headers=_headers(),
            json=payload,
        )

    if resp.status_code != 200:
        detail = resp.text
        try:
            detail = resp.json().get("error", detail)
        except Exception:
            pass
        raise RuntimeError(f"Runway API error ({resp.status_code}): {detail}")

    return resp.json()


def get_task_status(task_id: str) -> dict:
    """Poll the status of a Runway generation task."""
    if not RUNWAY_API_KEY:
        raise RuntimeError("RUNWAY_API_KEY is not set")

    with httpx.Client(timeout=15) as client:
        resp = client.get(
            f"{RUNWAY_BASE_URL}/tasks/{task_id}",
            headers=_headers(),
        )

    if resp.status_code != 200:
        raise RuntimeError(f"Runway status check failed ({resp.status_code})")

    return resp.json()


def download_output(output_url: str, dest_path: str) -> str:
    """Download a generated video from Runway output URL to a local file."""
    with httpx.Client(timeout=120, follow_redirects=True) as client:
        resp = client.get(output_url)

    if resp.status_code != 200:
        raise RuntimeError(f"Download failed ({resp.status_code})")

    with open(dest_path, "wb") as f:
        f.write(resp.content)

    return dest_path
