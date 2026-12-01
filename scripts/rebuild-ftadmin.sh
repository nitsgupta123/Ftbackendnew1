#!/usr/bin/env bash
set -euo pipefail
cd /var/www/ftadmin
echo "=== building ==="
docker compose -f docker-compose.prod.yml build
echo "=== recreating ==="
docker compose -f docker-compose.prod.yml up -d --force-recreate
echo "=== waiting for health ==="
for i in $(seq 1 90); do
  api_ok=0
  web_ok=0
  curl -fsS http://127.0.0.1:4000/health >/dev/null 2>&1 && api_ok=1
  code=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:4010/panel/ || true)
  if [ "$code" = "200" ] || [ "$code" = "307" ] || [ "$code" = "308" ]; then
    web_ok=1
  fi
  if [ "$api_ok" = "1" ] && [ "$web_ok" = "1" ]; then
    echo "Healthy after attempt $i"
    break
  fi
  sleep 4
  if [ "$i" -eq 90 ]; then
    echo "Timed out api=$api_ok web=$web_ok code=$code"
    docker compose -f docker-compose.prod.yml logs --tail 120
    exit 1
  fi
done

BACKUP=$(ls -1dt /root/backups/ftadmin-* | head -1)
cp -a /etc/apache2/sites-enabled/fayyaz.travel-le-ssl.conf "$BACKUP/fayyaz.travel-le-ssl.conf.before-cutover" 2>/dev/null || true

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
print("Apache panel -> :4010")
PY
if [ -f /etc/apache2/sites-enabled/ftadmin.conf ]; then
  sed -i 's#127.0.0.1:4000/panel#127.0.0.1:4010/panel#g' /etc/apache2/sites-enabled/ftadmin.conf
fi
apache2ctl configtest
systemctl reload apache2
echo "=== public ==="
curl -sI https://fayyaz.travel/panel/ | head -15
curl -s http://127.0.0.1:4000/health; echo
git log -1 --oneline
