#!/usr/bin/env bash
set -euo pipefail

cd /var/www/ftadmin

DB_HOST=$(grep -E '^DB_HOST=' .env.production | cut -d= -f2- | tr -d '\r')
DB_PORT=$(grep -E '^DB_PORT=' .env.production | cut -d= -f2- | tr -d '\r')
DB_USER=$(grep -E '^DB_USER=' .env.production | cut -d= -f2- | tr -d '\r')
DB_PASSWORD=$(grep -E '^DB_PASSWORD=' .env.production | cut -d= -f2- | tr -d '\r')
DB_NAME=$(grep -E '^DB_NAME=' .env.production | cut -d= -f2- | tr -d '\r')
export MYSQL_PWD="$DB_PASSWORD"

mysql_q() {
  mysql -h"$DB_HOST" -P"$DB_PORT" -u"$DB_USER" "$DB_NAME" "$@"
}

echo "=== before: admin_users ==="
mysql_q -e "SHOW COLUMNS FROM admin_users;"
echo "=== before: suppliers (if exists) ==="
mysql_q -e "SHOW COLUMNS FROM suppliers;" 2>&1 || echo "(no suppliers)"

echo "=== apply SQL migrations with mysql (idempotent where possible) ==="

# Email verification on admin_users
HAS_EV=$(mysql_q -N -e "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA='$DB_NAME' AND TABLE_NAME='admin_users' AND COLUMN_NAME='email_verified'")
if [ "$HAS_EV" = "0" ]; then
  echo "Adding email_verified columns..."
  mysql_q <<'SQL'
ALTER TABLE admin_users
  ADD COLUMN email_verified TINYINT(1) NOT NULL DEFAULT 0 AFTER is_active,
  ADD COLUMN email_verification_token VARCHAR(64) NULL AFTER email_verified,
  ADD COLUMN email_verification_expires_at TIMESTAMP NULL AFTER email_verification_token;
UPDATE admin_users
SET email_verified = 1
WHERE email_verification_token IS NULL;
CREATE INDEX idx_admin_users_email_verified ON admin_users (email_verified);
CREATE INDEX idx_admin_users_verification_token ON admin_users (email_verification_token);
SQL
else
  echo "email_verified already present"
  mysql_q -e "UPDATE admin_users SET email_verified = 1 WHERE email_verification_token IS NULL;"
fi

# Run remaining npm migrations inside the container (has node_modules + env)
echo "=== docker npm migrations ==="
docker compose -f docker-compose.prod.yml exec -T \
  -e DB_HOST="$DB_HOST" \
  -e DB_PORT="$DB_PORT" \
  -e DB_USER="$DB_USER" \
  -e DB_PASSWORD="$DB_PASSWORD" \
  -e DB_NAME="$DB_NAME" \
  app sh -lc '
set -e
run() { echo "---- $1 ----"; npm run "$1" || echo "WARN $1 failed"; }
run db:migrate:admin
run db:migrate:email-verification
run db:migrate:admin-role-string
run db:migrate:permissions
run db:migrate:permissions-role-string
run db:migrate:user-permissions
run db:migrate:audit
run db:migrate:categories
run db:migrate:package-catalog
run db:migrate:pricing-rules
run db:migrate:promotions
run db:migrate:templates
run db:migrate:settings
run db:migrate:quote-emails
run db:migrate:blogs
run db:migrate:blog-scheduled
run db:migrate:blog-related-approval
run db:migrate:pages
run db:migrate:suppliers
node --input-type=module <<'"'"'NODE'"'"'
import mysql from "mysql2/promise";
import fs from "fs";

const config = {
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "fayyaz_new",
  multipleStatements: true,
};

async function columnExists(conn, table, column) {
  const [rows] = await conn.query(
    `SELECT COUNT(*) AS c FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [config.database, table, column]
  );
  return Number(rows[0].c) > 0;
}

async function ensureColumn(conn, table, column, ddl) {
  if (await columnExists(conn, table, column)) {
    console.log(`skip ${table}.${column}`);
    return;
  }
  console.log(`add ${table}.${column}`);
  await conn.query(ddl);
}

const conn = await mysql.createConnection(config);
try {
  await ensureColumn(
    conn,
    "suppliers",
    "whatsapp_number",
    "ALTER TABLE suppliers ADD COLUMN whatsapp_number VARCHAR(100) NULL AFTER contact_person"
  );
  await ensureColumn(
    conn,
    "suppliers",
    "additional_contacts",
    "ALTER TABLE suppliers ADD COLUMN additional_contacts JSON NULL AFTER contact_number"
  );
  for (const file of [
    "scripts/migrate-alter-supplier-whatsapp.sql",
    "scripts/migrate-alter-supplier-additional-contacts.sql",
    "scripts/migrate-alter-supplier-active-status.sql",
    "scripts/migrate-alter-supplier-relationship-status.sql",
    "scripts/migrate-add-deleted-status.sql",
    "scripts/migrate-add-package-updated-at-index.sql",
  ]) {
    if (!fs.existsSync(file)) {
      console.log(`missing ${file}`);
      continue;
    }
    console.log(`run ${file}`);
    try {
      await conn.query(fs.readFileSync(file, "utf8"));
      console.log(`OK ${file}`);
    } catch (e) {
      console.log(`WARN ${file}: ${e.message}`);
    }
  }
} finally {
  await conn.end();
}
NODE
'

echo "=== after: admin_users ==="
mysql_q -e "SHOW COLUMNS FROM admin_users;"
echo "=== after: suppliers ==="
mysql_q -e "SHOW COLUMNS FROM suppliers;" 2>&1 || true

echo "=== smoke login column query ==="
mysql_q -e "SELECT id, email, email_verified, is_active FROM admin_users LIMIT 5;"

echo "DONE"
