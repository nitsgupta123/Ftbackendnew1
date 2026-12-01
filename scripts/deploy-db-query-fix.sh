#!/usr/bin/env bash
set -euo pipefail
cd /var/www/ftadmin

echo "=== rebuild with db.ts fix ==="
docker compose -f docker-compose.prod.yml up -d --build --force-recreate

echo "=== wait healthy ==="
for i in $(seq 1 60); do
  if curl -fsS http://127.0.0.1:4000/health >/dev/null 2>&1 \
    && [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:4010/panel)" = "200" ]; then
    echo "healthy attempt=$i"
    break
  fi
  sleep 3
  if [ "$i" -eq 60 ]; then
    docker compose -f docker-compose.prod.yml logs --tail 80
    exit 1
  fi
done

echo "=== dashboard API smoke (needs a token or expect 401, not 500) ==="
# Hit dashboard without auth — should be 401, proving route works
code=$(curl -s -o /tmp/dash.json -w '%{http_code}' http://127.0.0.1:4000/api/dashboard)
echo "dashboard_unauth=$code body=$(head -c 200 /tmp/dash.json)"

# Create a short-lived login if possible using known seed? skip passwords.
# Instead run a direct SQL LIMIT via node inside container to prove query path.
docker compose -f docker-compose.prod.yml exec -T app npx tsx --eval '
import { query, verifyDbConnection } from "./src/lib/db.ts";
await verifyDbConnection(3, 500);
const rows = await query("SELECT id, email FROM admin_users ORDER BY id ASC LIMIT ?", [3]);
console.log("limit_ok", Array.isArray(rows) ? rows.length : rows);
const blogs = await query("SELECT id, title FROM blog_posts ORDER BY id DESC LIMIT ?", [5]);
console.log("blogs_limit_ok", Array.isArray(blogs) ? blogs.length : blogs);
'

echo "=== recent Incorrect arguments ==="
sleep 2
docker logs --since 1m ftadmin-app-1 2>&1 | grep -c 'Incorrect arguments' || echo 0
echo DONE
