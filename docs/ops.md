# AFLIX Deployment Notes

Ubuntu server requirements

- nginx
- python3
- ffmpeg

Production deployment (current)

- GitHub Actions on self-hosted runner (`realchoi`, `ec2`) deploys `frontend/` to `~/realchoi.com/aflix`
- Nginx virtual host `aflix.realchoi.com` serves from `/home/syc211569/realchoi.com/aflix`

Future deployment steps

- nginx reverse proxy for backend API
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
