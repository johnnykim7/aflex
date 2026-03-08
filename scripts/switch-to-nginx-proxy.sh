#!/usr/bin/env bash
set -euo pipefail

CONF_SRC="${1:-$PWD/nginx/aflix.realchoi.com.conf}"
CONF_DST="/etc/nginx/sites-available/aflix.realchoi.com"
ENABLED_LINK="/etc/nginx/sites-enabled/aflix.realchoi.com"
CLOUDFLARED_CFG="$HOME/.cloudflared/config.yml"

if [[ ! -f "$CONF_SRC" ]]; then
  echo "[ERROR] nginx conf source missing: $CONF_SRC" >&2
  exit 1
fi

echo "[1/4] install nginx vhost"
sudo cp -a "$CONF_SRC" "$CONF_DST"
sudo ln -sfn "$CONF_DST" "$ENABLED_LINK"

echo "[2/4] test/reload nginx"
sudo /usr/sbin/nginx -t
sudo systemctl reload nginx

echo "[3/4] switch cloudflared aflix origin to localhost:80"
python3 - <<'PY'
from pathlib import Path
p=Path("/home/syc211569/.cloudflared/config.yml")
s=p.read_text()
s=s.replace("- hostname: aflix.realchoi.com\n    service: http://localhost:8000\n",
            "- hostname: aflix.realchoi.com\n    service: http://localhost:80\n")
p.write_text(s)
print("cloudflared config updated -> localhost:80")
PY
systemctl --user restart cloudflared-realchoi.service

echo "[4/4] checks"
curl -sS http://127.0.0.1:8000/health || true
echo
curl -sSI http://aflix.realchoi.com | sed -n '1,12p' || true
echo
curl -sS http://aflix.realchoi.com/health || true
echo

echo "[DONE] switched to nginx reverse proxy architecture"
