"""Real face swap engine using InsightFace + inswapper_128."""

import cv2
import numpy as np
import insightface
from insightface.app import FaceAnalysis
from pathlib import Path

# Singleton instances (heavy to load, reuse across requests)
_face_app = None
_swapper = None

INSWAPPER_MODEL = Path.home() / ".insightface" / "models" / "inswapper_128.onnx"


def _get_models():
    global _face_app, _swapper
    if _face_app is None:
        _face_app = FaceAnalysis(name="buffalo_l", providers=["CPUExecutionProvider"])
        _face_app.prepare(ctx_id=0, det_size=(640, 640))
    if _swapper is None:
        _swapper = insightface.model_zoo.get_model(
            str(INSWAPPER_MODEL), providers=["CPUExecutionProvider"]
        )
    return _face_app, _swapper


def apply_faceswap_video(
    video_path: str,
    artist_image_path: str,
    output_path: str,
):
    """Apply face swap to every frame of a video.

    Args:
        video_path: Input video file path
        artist_image_path: Source face image (artist) path
        output_path: Output video file path
    """
    app, swapper = _get_models()

    # Load artist face
    artist_img = cv2.imread(artist_image_path)
    if artist_img is None:
        raise RuntimeError(f"Cannot read artist image: {artist_image_path}")

    artist_faces = app.get(artist_img)
    if not artist_faces:
        raise RuntimeError("No face detected in artist image")

    source_face = artist_faces[0]

    # Open video
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open video: {video_path}")

    fps = cap.get(cv2.CAP_PROP_FPS) or 24
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

    # Output writer
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(output_path, fourcc, fps, (width, height))

    frame_idx = 0
    try:
        while True:
            ret, frame = cap.read()
            if not ret:
                break

            # Detect faces in this frame
            faces = app.get(frame)
            if faces:
                # Swap all detected faces
                for face in faces:
                    frame = swapper.get(frame, face, source_face, paste_back=True)

            writer.write(frame)
            frame_idx += 1

            if frame_idx % 10 == 0:
                print(f"[faceswap] Processing frame {frame_idx}/{total_frames}")
    finally:
        cap.release()
        writer.release()

    # Re-mux with ffmpeg to get proper mp4 + copy audio from original
    import subprocess
    import shutil

    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg:
        temp_output = output_path + ".tmp.mp4"
        try:
            subprocess.run(
                [
                    ffmpeg, "-y",
                    "-i", output_path,      # video from opencv (no audio)
                    "-i", video_path,        # original (for audio)
                    "-c:v", "libx264", "-preset", "fast",
                    "-c:a", "aac", "-b:a", "128k",
                    "-map", "0:v:0",         # video from swapped
                    "-map", "1:a:0?",        # audio from original (optional)
                    "-shortest",
                    temp_output,
                ],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.PIPE,
                text=True,
            )
            if Path(temp_output).exists():
                Path(output_path).unlink(missing_ok=True)
                Path(temp_output).rename(output_path)
        except Exception as e:
            print(f"[faceswap] ffmpeg remux failed: {e}")
            # Keep the opencv output as-is

    print(f"[faceswap] Done: {frame_idx} frames processed -> {output_path}")
