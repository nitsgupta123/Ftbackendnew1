#!/usr/bin/env bash
set -euo pipefail
cd /var/www/ftadmin

echo "=== rebuild/restart ==="
docker compose -f docker-compose.prod.yml up -d --build --force-recreate

echo "=== wait healthy ==="
for i in $(seq 1 60); do
  api_ok=0
  web_ok=0
  curl -fsS http://127.0.0.1:4000/health >/dev/null 2>&1 && api_ok=1
  code=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:4010/panel || true)
  if [ "$code" = "200" ] || [ "$code" = "307" ] || [ "$code" = "308" ]; then
    web_ok=1
  fi
  if [ "$api_ok" = "1" ] && [ "$web_ok" = "1" ]; then
    echo "healthy attempt=$i"
    break
  fi
  sleep 3
  if [ "$i" -eq 60 ]; then
    docker compose -f docker-compose.prod.yml logs --tail 80
    exit 1
  fi
done

# Ensure Apache still points panel to 4010
if ! grep -q '127.0.0.1:4010/panel' /etc/apache2/sites-enabled/fayyaz.travel-le-ssl.conf; then
  sed -i 's#127.0.0.1:4000/panel#127.0.0.1:4010/panel#g' /etc/apache2/sites-enabled/fayyaz.travel-le-ssl.conf
  apache2ctl configtest && systemctl reload apache2
fi

echo "=== login column smoke (should not be ER_BAD_FIELD) ==="
printf '%s' '{"email":"admin@ftadmin.local","password":"definitely-wrong-password"}' > /tmp/login.json
curl -s -X POST http://127.0.0.1:4000/api/auth/login \
  -H 'content-type: application/json' \
  --data-binary @/tmp/login.json
echo
curl -s -X POST https://fayyaz.travel/api/auth/login \
  -H 'content-type: application/json' \
  --data-binary @/tmp/login.json
echo

echo "=== public panel ==="
curl -sI https://fayyaz.travel/panel | head -12
curl -s http://127.0.0.1:4000/health; echo

# Catch any new unknown-column errors in recent logs
echo "=== recent unknown column errors ==="
docker logs --since 2m ftadmin-app-1 2>&1 | grep -i 'Unknown column' || echo '(none)'

echo DONE
git log -1 --oneline
