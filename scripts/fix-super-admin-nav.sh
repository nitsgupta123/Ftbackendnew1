#!/usr/bin/env bash
set -euo pipefail
cd /var/www/ftadmin

DB_HOST=$(grep -E '^DB_HOST=' .env.production | cut -d= -f2- | tr -d '\r')
DB_PORT=$(grep -E '^DB_PORT=' .env.production | cut -d= -f2- | tr -d '\r')
DB_USER=$(grep -E '^DB_USER=' .env.production | cut -d= -f2- | tr -d '\r')
DB_PASSWORD=$(grep -E '^DB_PASSWORD=' .env.production | cut -d= -f2- | tr -d '\r')
DB_NAME=$(grep -E '^DB_NAME=' .env.production | cut -d= -f2- | tr -d '\r')
export MYSQL_PWD="$DB_PASSWORD"

echo "=== user ==="
mysql -h"$DB_HOST" -P"$DB_PORT" -u"$DB_USER" "$DB_NAME" -e \
  "SELECT id, email, role, is_active FROM admin_users WHERE email='manish.inncelerator@gmail.com';"

echo "=== user overrides ==="
mysql -h"$DB_HOST" -P"$DB_PORT" -u"$DB_USER" "$DB_NAME" -e \
  "SELECT * FROM user_permissions WHERE user_id=13;" 2>/dev/null || echo '(no overrides table/rows)'

echo "=== admin role blogs/pages/users ==="
mysql -h"$DB_HOST" -P"$DB_PORT" -u"$DB_USER" "$DB_NAME" -e \
  "SELECT role, module_key, can_view, can_edit, can_delete FROM role_permissions WHERE role IN ('admin','super_admin') AND module_key IN ('blogs','blog_categories','pages','users','roles','settings','packages','dashboard') ORDER BY role, module_key;"

echo "=== grant full super_admin matrix + clear manish overrides ==="
mysql -h"$DB_HOST" -P"$DB_PORT" -u"$DB_USER" "$DB_NAME" <<'SQL'
UPDATE admin_users
SET role = 'super_admin', is_active = 1, email_verified = 1
WHERE email = 'manish.inncelerator@gmail.com';

DELETE FROM user_permissions WHERE user_id = (
  SELECT id FROM (SELECT id FROM admin_users WHERE email = 'manish.inncelerator@gmail.com') t
);

-- Ensure every known module is fully granted for super_admin
INSERT INTO role_permissions (role, module_key, can_view, can_edit, can_delete)
SELECT 'super_admin', module_key, 1, 1, 1
FROM (
  SELECT DISTINCT module_key FROM role_permissions
  UNION SELECT 'dashboard'
  UNION SELECT 'settings'
  UNION SELECT 'users'
  UNION SELECT 'roles'
  UNION SELECT 'blogs'
  UNION SELECT 'blog_categories'
  UNION SELECT 'pages'
  UNION SELECT 'packages'
  UNION SELECT 'package_categories'
  UNION SELECT 'package_types'
  UNION SELECT 'package_themes'
  UNION SELECT 'pricing_rules'
  UNION SELECT 'suppliers'
  UNION SELECT 'enquiries'
  UNION SELECT 'supplier_quote_tool'
  UNION SELECT 'promotions'
) keys
ON DUPLICATE KEY UPDATE
  can_view = 1,
  can_edit = 1,
  can_delete = 1,
  updated_at = CURRENT_TIMESTAMP;
SQL

echo "=== after ==="
mysql -h"$DB_HOST" -P"$DB_PORT" -u"$DB_USER" "$DB_NAME" -e \
  "SELECT role, module_key, can_view FROM role_permissions WHERE role='super_admin' AND module_key IN ('blogs','pages','users','roles','packages','settings') ORDER BY module_key;"
mysql -h"$DB_HOST" -P"$DB_PORT" -u"$DB_USER" "$DB_NAME" -e \
  "SELECT id, email, role FROM admin_users WHERE email='manish.inncelerator@gmail.com';"
echo DONE
