#!/usr/bin/env bash
set -euo pipefail
cd /var/www/ftadmin
DB_HOST=$(grep -E '^DB_HOST=' .env.production | cut -d= -f2- | tr -d '\r')
DB_PORT=$(grep -E '^DB_PORT=' .env.production | cut -d= -f2- | tr -d '\r')
DB_USER=$(grep -E '^DB_USER=' .env.production | cut -d= -f2- | tr -d '\r')
DB_PASSWORD=$(grep -E '^DB_PASSWORD=' .env.production | cut -d= -f2- | tr -d '\r')
DB_NAME=$(grep -E '^DB_NAME=' .env.production | cut -d= -f2- | tr -d '\r')
export MYSQL_PWD="$DB_PASSWORD"

mysql -h"$DB_HOST" -P"$DB_PORT" -u"$DB_USER" "$DB_NAME" -e "
DELETE FROM user_permissions WHERE user_id=13;
SELECT COUNT(*) AS overrides_left FROM user_permissions WHERE user_id=13;
SELECT id, email, role, is_active FROM admin_users WHERE id=13;
"

# wait for container
for i in $(seq 1 30); do
  curl -fsS http://127.0.0.1:4000/health >/dev/null 2>&1 && break
  sleep 2
done
curl -s http://127.0.0.1:4000/health; echo
curl -s -o /dev/null -w 'panel=%{http_code}\n' https://fayyaz.travel/panel
echo DONE
