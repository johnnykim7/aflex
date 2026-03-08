#!/usr/bin/env bash
set -euo pipefail

NGINX_SITE="/etc/nginx/sites-available/realchoi"
SNIPPET_FILE="$(mktemp)"
trap 'rm -f "$SNIPPET_FILE"' EXIT

cat > "$SNIPPET_FILE" <<'EOF'
# aflix.realchoi.com
server {
    listen 80;
    listen [::]:80;
    server_name aflix.realchoi.com;

    root /home/syc211569/realchoi.com/aflix;
    index index.html;
    charset utf-8;

    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;

    location / {
        try_files $uri $uri/ /index.html;
    }
}

EOF

# Backup once per run
sudo cp -a "$NGINX_SITE" "${NGINX_SITE}.bak-$(date +%Y%m%d-%H%M%S)"

# Insert before wildcard server block if not already present
if grep -q "server_name aflix.realchoi.com;" "$NGINX_SITE"; then
  echo "[nginx] aflix.realchoi.com already configured"
else
  sudo awk -v snippet="$(sed 's/[&/]/\\&/g' "$SNIPPET_FILE" | tr '\n' '\f')" '
    BEGIN { inserted=0 }
    {
      if (!inserted && $0 ~ /server_name[[:space:]]+www\.realchoi\.com[[:space:]]+\*\.realchoi\.com;/) {
        gsub("\f", "\n", snippet)
        print snippet
        inserted=1
      }
      print $0
    }
  ' "$NGINX_SITE" | sudo tee "$NGINX_SITE" >/dev/null
  echo "[nginx] inserted aflix server block"
fi

sudo nginx -t
sudo systemctl reload nginx

echo "[nginx] applied and reloaded successfully"
