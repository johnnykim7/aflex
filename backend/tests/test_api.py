import io
import os
import tempfile
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient


@pytest.fixture(autouse=True)
def _isolated_data(tmp_path, monkeypatch):
    """Use a temporary directory for all data so tests don't touch real files."""
    video_dir = tmp_path / "videos"
    thumb_dir = tmp_path / "thumbs"
    db_path = tmp_path / "aflix.db"
    video_dir.mkdir()
    thumb_dir.mkdir()

    # Patch db module before main imports it
    import backend.app.db as db_mod

    monkeypatch.setattr(db_mod, "DB_PATH", db_path)

    import backend.app.main as main_mod

    monkeypatch.setattr(main_mod, "VIDEO_DIR", video_dir)
    monkeypatch.setattr(main_mod, "THUMB_DIR", thumb_dir)
    monkeypatch.setattr(main_mod, "UPLOAD_KEY", "")
    monkeypatch.setattr(main_mod, "MAX_UPLOAD_BYTES", 10 * 1024 * 1024)
    # Disable ffmpeg/ffprobe in tests
    monkeypatch.setattr(main_mod, "FFMPEG_BIN", None)
    monkeypatch.setattr(main_mod, "FFPROBE_BIN", None)

    db_mod.init_db()


@pytest.fixture()
def client():
    from backend.app.main import app

    return TestClient(app, raise_server_exceptions=False)


def _make_upload(filename="test.mp4", content=b"fake-video", category="originals"):
    return {
        "file": (filename, io.BytesIO(content), "video/mp4"),
    }, {"category": category}


# ---------- GET /health ----------

def test_health(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


# ---------- POST /api/videos ----------

def test_upload_success(client):
    files, data = _make_upload()
    res = client.post("/api/videos", files=files, data=data)
    assert res.status_code == 200
    body = res.json()
    assert body["filename"] == "test.mp4"
    assert body["category"] == "originals"


def test_upload_invalid_category(client):
    files, data = _make_upload(category="invalid")
    res = client.post("/api/videos", files=files, data=data)
    assert res.status_code == 400
    assert "Invalid category" in res.json()["detail"]


def test_upload_invalid_extension(client):
    files = {"file": ("malware.exe", io.BytesIO(b"bad"), "application/octet-stream")}
    res = client.post("/api/videos", files=files, data={"category": "originals"})
    assert res.status_code == 400
    assert "Unsupported file type" in res.json()["detail"]


def test_upload_path_traversal_blocked(client):
    files = {"file": ("../../etc/passwd", io.BytesIO(b"hack"), "video/mp4")}
    res = client.post("/api/videos", files=files, data={"category": "originals"})
    # Should either sanitize to "passwd" (no .mp4 ext → 400) or block traversal
    assert res.status_code == 400


def test_upload_empty_filename(client):
    files = {"file": ("", io.BytesIO(b"data"), "video/mp4")}
    res = client.post("/api/videos", files=files, data={"category": "originals"})
    assert res.status_code in (400, 422)


def test_upload_duplicate_filename_gets_suffix(client):
    files1, data1 = _make_upload(filename="dup.mp4")
    res1 = client.post("/api/videos", files=files1, data=data1)
    assert res1.status_code == 200
    assert res1.json()["filename"] == "dup.mp4"

    files2, data2 = _make_upload(filename="dup.mp4")
    res2 = client.post("/api/videos", files=files2, data=data2)
    assert res2.status_code == 200
    assert res2.json()["filename"] == "dup_1.mp4"


def test_upload_auth_required(client, monkeypatch):
    import backend.app.main as main_mod

    monkeypatch.setattr(main_mod, "UPLOAD_KEY", "secret123")

    files, data = _make_upload()
    # No key
    res = client.post("/api/videos", files=files, data=data)
    assert res.status_code == 403

    # Wrong key
    files, data = _make_upload()
    res = client.post("/api/videos", files=files, data=data, headers={"x-upload-key": "wrong"})
    assert res.status_code == 403

    # Correct key
    files, data = _make_upload()
    res = client.post("/api/videos", files=files, data=data, headers={"x-upload-key": "secret123"})
    assert res.status_code == 200


# ---------- GET /api/videos ----------

def test_list_videos_empty(client):
    res = client.get("/api/videos")
    assert res.status_code == 200
    assert res.json() == []


def test_list_videos_after_upload(client):
    files, data = _make_upload()
    client.post("/api/videos", files=files, data=data)

    res = client.get("/api/videos")
    assert res.status_code == 200
    items = res.json()
    assert len(items) == 1
    assert items[0]["filename"] == "test.mp4"
    assert items[0]["category"] == "originals"
