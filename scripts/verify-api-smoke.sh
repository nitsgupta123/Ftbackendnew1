#!/usr/bin/env bash
set -euo pipefail
for path in /api/packages /api/blogs /api/suppliers /api/pages /api/enquiries /api/dashboard /api/categories /api/users /api/permissions/me; do
  code=$(curl -s -o /tmp/out.json -w '%{http_code}' "http://127.0.0.1:4000${path}")
  body=$(head -c 120 /tmp/out.json | tr '\n' ' ')
  echo "$path -> $code $body"
done
echo "===="
docker logs --since 5m ftadmin-app-1 2>&1 | grep -E 'Incorrect arguments|Unknown column|ER_WRONG' || echo '(none)'
curl -sI https://fayyaz.travel/panel | head -8
curl -s http://127.0.0.1:4000/health; echo
