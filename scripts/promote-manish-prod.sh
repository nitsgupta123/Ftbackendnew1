#!/usr/bin/env bash
set -euo pipefail
cd /var/www/ftadmin
docker compose -f docker-compose.prod.yml exec -T app \
  node scripts/promote-super-admin.mjs manish.inncelerator@gmail.com
mysql_pwd=$(grep -E '^DB_PASSWORD=' .env.production | cut -d= -f2- | tr -d '\r')
db_user=$(grep -E '^DB_USER=' .env.production | cut -d= -f2- | tr -d '\r')
db_host=$(grep -E '^DB_HOST=' .env.production | cut -d= -f2- | tr -d '\r')
db_port=$(grep -E '^DB_PORT=' .env.production | cut -d= -f2- | tr -d '\r')
db_name=$(grep -E '^DB_NAME=' .env.production | cut -d= -f2- | tr -d '\r')
export MYSQL_PWD="$mysql_pwd"
mysql -h"$db_host" -P"$db_port" -u"$db_user" "$db_name" -e \
  "SELECT id, email, full_name, role, is_active, email_verified FROM admin_users WHERE email='manish.inncelerator@gmail.com';"
