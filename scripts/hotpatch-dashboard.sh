#!/usr/bin/env bash
set -euo pipefail
cd /var/www/ftadmin

cp /tmp/dashboard-repository.ts src/lib/dashboard-repository.ts
cp /tmp/db.ts src/lib/db.ts 2>/dev/null || true

docker compose -f docker-compose.prod.yml cp src/lib/dashboard-repository.ts app:/app/src/lib/dashboard-repository.ts
docker compose -f docker-compose.prod.yml cp src/lib/db.ts app:/app/src/lib/db.ts
docker compose -f docker-compose.prod.yml restart app

for i in $(seq 1 40); do
  if curl -fsS http://127.0.0.1:4000/health >/dev/null 2>&1; then
    echo "api healthy attempt=$i"
    break
  fi
  sleep 2
done

docker compose -f docker-compose.prod.yml cp scripts/mint-and-test-api.mjs app:/app/scripts/mint-and-test-api.mjs
docker compose -f docker-compose.prod.yml exec -T app node scripts/mint-and-test-api.mjs
echo "===="
docker logs --since 1m ftadmin-app-1 2>&1 | grep -E 'Incorrect arguments|Invalid time|Unknown column|ER_WRONG' || echo '(none)'
