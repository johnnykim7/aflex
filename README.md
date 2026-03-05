# AFLIX Demo

A Netflix-like demo video streaming service.

This project demonstrates a minimal video platform with:

- Video upload
- Video list browsing
- Video playback via HLS streaming

The system is designed to run on a single Ubuntu server.

---

## Architecture

Components

Frontend
- Simple HTML interface
- Video player using HLS.js

Backend
- FastAPI service
- Video upload API
- Metadata storage (SQLite)

Media Processing
- ffmpeg
- Thumbnail extraction
- HLS conversion

Server

Ubuntu
├ nginx
├ FastAPI backend
└ media storage

---

## Storage Structure

/data/aflix/

uploads/
   video_id/
       source.mp4
       thumb.jpg
       hls/
           master.m3u8
           seg_000.ts

---

## Roadmap

Initial version

- Upload video
- List videos
- Play videos

Future improvements

- Multi bitrate streaming
- Authentication
- Admin panel
- Video deletion

---

## Deployment

Ubuntu server components

- nginx
- FastAPI
- ffmpeg
- SQLite

The backend runs via systemd and nginx serves the media files.

More details will be documented in docs/ops.md.

.. PR TEST ..
test
test
test 2026년 3월  5일 목요일 11시 52분 08초 KST
