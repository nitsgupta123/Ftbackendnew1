#!/usr/bin/env bash
set -euo pipefail

TS=$(date +%Y%m%d%H%M%S)
BACKUP=/root/backups/ftadmin-$TS
APP=/var/www/ftadmin

mkdir -p /root/backups "$BACKUP"
cp -a "$APP/.env.production" "$BACKUP/"
cp -a "$APP/docker-compose.prod.yml" "$BACKUP/" 2>/dev/null || true
cp -a /etc/apache2/sites-enabled/fayyaz.travel-le-ssl.conf "$BACKUP/"
cp -a /etc/apache2/sites-enabled/ftadmin.conf "$BACKUP/" 2>/dev/null || true

cd "$APP"
git rev-parse --short HEAD > "$BACKUP/PREV_COMMIT.txt"
git branch --show-current > "$BACKUP/PREV_BRANCH.txt"
echo "Backup at $BACKUP"

# Ensure we are on the feature branch (already checked out) and apply local Docker fixes
if [ ! -f .env.production ]; then
  cp "$BACKUP/.env.production" .env.production
fi
grep -q '^API_URL=' .env.production || echo 'API_URL=http://127.0.0.1:4000' >> .env.production

# Patch Dockerfile for peer deps + start script (in case tree lacks the fixes)
if grep -q 'RUN npm ci$' Dockerfile; then
  sed -i 's/RUN npm ci$/RUN npm ci --legacy-peer-deps/' Dockerfile
fi
if grep -q 'npm run start:web' Dockerfile; then
  sed -i 's/npm run start:web/npm run start/g' Dockerfile
fi

cat > docker-compose.prod.yml <<'EOF'
services:
  app:
    build: .
    restart: unless-stopped
    env_file:
      - .env.production
    environment:
      SKIP_DB_INIT: "true"
      API_PORT: "4000"
      API_HOST: "0.0.0.0"
      DB_HOST: "127.0.0.1"
      # DB_NAME intentionally not overridden here: .env.production is the single
      # source of truth (fz). A hardcoded value here shadowed env_file and broke
      # the API with "Unknown database".
      API_URL: "http://127.0.0.1:4000"
      PORT: "4010"
      HOSTNAME: "0.0.0.0"
    network_mode: host
    command: ["sh", "-c", "concurrently -n api,web -c blue,green \"npm run start:api\" \"npx next start -H 0.0.0.0 -p 4010\""]
    volumes:
      - uploads:/app/uploads

volumes:
  uploads:
EOF

echo "=== building (Apache still on old :4000 until healthy) ==="
docker compose -f docker-compose.prod.yml build

echo "=== recreating container ==="
docker compose -f docker-compose.prod.yml up -d --force-recreate

echo "=== waiting for API :4000 and Next :4010 ==="
for i in $(seq 1 90); do
  api_ok=0
  web_ok=0
  curl -fsS http://127.0.0.1:4000/health >/dev/null 2>&1 && api_ok=1
  code=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:4010/panel/ || true)
  if [ "$code" = "200" ] || [ "$code" = "307" ] || [ "$code" = "308" ]; then
    web_ok=1
  fi
  if [ "$api_ok" = "1" ] && [ "$web_ok" = "1" ]; then
    echo "Healthy (api+web) after attempt $i"
    break
  fi
  sleep 4
  if [ "$i" -eq 90 ]; then
    echo "Health check timed out api=$api_ok web=$web_ok code=$code"
    docker compose -f docker-compose.prod.yml logs --tail 120
    exit 1
  fi
done

echo "=== switching Apache /panel to :4010 ==="
python3 - <<'PY'
from pathlib import Path
path = Path("/etc/apache2/sites-enabled/fayyaz.travel-le-ssl.conf")
text = path.read_text()
text = text.replace("http://127.0.0.1:4000/panel", "http://127.0.0.1:4010/panel")
if "ProxyPass        /_next/" not in text:
    needle = "ProxyPass        /panel/ http://127.0.0.1:4010/panel/\nProxyPassReverse /panel/ http://127.0.0.1:4010/panel/\n"
    extra = needle + "\n# Next.js assets\nProxyPass        /_next/ http://127.0.0.1:4010/_next/\nProxyPassReverse /_next/ http://127.0.0.1:4010/_next/\n"
    if needle in text:
        text = text.replace(needle, extra, 1)
path.write_text(text)
print("Updated SSL vhost panel -> :4010")
PY
if [ -f /etc/apache2/sites-enabled/ftadmin.conf ]; then
  sed -i 's#127.0.0.1:4000/panel#127.0.0.1:4010/panel#g' /etc/apache2/sites-enabled/ftadmin.conf
fi
apache2ctl configtest
systemctl reload apache2

echo "=== public checks ==="
curl -sI https://fayyaz.travel/panel/ | head -15
curl -s http://127.0.0.1:4000/health; echo
echo "Deploy complete. Backup: $BACKUP"
git log -1 --oneline
