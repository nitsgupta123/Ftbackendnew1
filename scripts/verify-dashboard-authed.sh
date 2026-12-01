#!/usr/bin/env bash
set -euo pipefail
cd /var/www/ftadmin

# Mint a short-lived JWT for an existing admin using production JWT_SECRET
TOKEN=$(docker compose -f docker-compose.prod.yml exec -T app npx tsx --eval '
(async () => {
  const jwt = (await import("@fastify/jwt")).default;
  const Fastify = (await import("fastify")).default;
  const { query } = await import("./src/lib/db.ts");
  const rows = await query("SELECT id, email, full_name, role FROM admin_users WHERE is_active = 1 AND email_verified = 1 ORDER BY id ASC LIMIT 1");
  const user = rows[0];
  if (!user) throw new Error("no admin user");
  const app = Fastify();
  await app.register(jwt, { secret: process.env.JWT_SECRET });
  const token = app.jwt.sign(
    { sub: String(user.id), email: user.email, name: user.full_name, role: user.role },
    { expiresIn: "10m" }
  );
  console.log(token);
  await app.close();
})().catch((e) => { console.error(e); process.exit(1); });
' | tr -d '\r' | tail -n 1)

echo "token_len=${#TOKEN}"
for path in /api/dashboard /api/packages /api/blogs /api/suppliers /api/pages /api/enquiries /api/categories /api/users /api/permissions/me; do
  code=$(curl -s -o /tmp/out.json -w '%{http_code}' -H "Authorization: Bearer $TOKEN" "http://127.0.0.1:4000${path}")
  body=$(head -c 160 /tmp/out.json | tr '\n' ' ')
  echo "$path -> $code $body"
done

echo "==== errors ===="
docker logs --since 2m ftadmin-app-1 2>&1 | grep -E 'Incorrect arguments|Unknown column|ER_WRONG|level.:50' || echo '(none)'
