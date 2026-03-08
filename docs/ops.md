# AFLIX Deployment Notes

Ubuntu server requirements

- nginx
- python3
- ffmpeg

Future deployment steps will include:

- nginx reverse proxy
- systemd backend service
- media storage configuration

## Backend (local development)

Run the backend locally for development.

### Setup

From the repository root:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
```

### Start server

```bash
uvicorn backend.app.main:app --reload --host 0.0.0.0 --port 8000
```

### Health check

Open in browser or use curl:

```
http://localhost:8000/health
```

Expected response:

```json
{"status": "ok"}
```
