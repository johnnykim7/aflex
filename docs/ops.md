# AFLIX Deployment Notes

## Current production architecture (as-is)

- Runtime: **FastAPI (uvicorn) direct service** on `127.0.0.1:8000`
- Service manager: `systemd --user`
  - unit: `aflix-backend.service`
- Public route: **Cloudflare Tunnel**
  - `aflix.realchoi.com -> http://localhost:8000`
- CI/CD: GitHub Actions (`self-hosted`, `realchoi`, `ec2`)

> Note: In current operation, `aflix.realchoi.com` is not served by nginx reverse proxy.

---

## Server requirements (current)

- Python 3.13+ runtime (project currently runs with `python3.13` venv)
- ffmpeg (thumbnail/media processing)
- cloudflared tunnel

Optional (not required for current aflix route):

- nginx (legacy/static-host fallback)

---

## Backend service (production)

### Unit file

`~/.config/systemd/user/aflix-backend.service`

### Key command

```bash
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

### Control

```bash
systemctl --user status aflix-backend.service
systemctl --user restart aflix-backend.service
journalctl --user -u aflix-backend.service -n 200 --no-pager
```

### Health check

```bash
curl -s http://127.0.0.1:8000/health
# expected: {"status":"ok"}
```

---

## Cloudflare Tunnel

Config file:

`~/.cloudflared/config.yml`

Required ingress rule:

```yaml
- hostname: aflix.realchoi.com
  service: http://localhost:8000
```

Apply/reload:

```bash
systemctl --user restart cloudflared-realchoi.service
systemctl --user status cloudflared-realchoi.service
```

If 403 challenge appears, verify Cloudflare WAF custom rule for `aflix.realchoi.com` is enabled.

---

## GitHub Actions deployment

Workflow:

- `.github/workflows/deploy-aflix.yml`

Current deploy behavior:

- `main` push -> deploy script syncs `frontend/` to `~/realchoi.com/aflix`

Note:

- Since current production route is direct FastAPI via tunnel, this static sync path is auxiliary.
- If you want strict single-path deployment, later unify either:
  1) nginx static serving path, or
  2) backend-served frontend path.

---

## Local development

From repo root:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.app.main:app --reload --host 0.0.0.0 --port 8000
```

Open:

- `http://localhost:8000/health`
