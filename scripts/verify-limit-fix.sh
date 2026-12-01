#!/usr/bin/env bash
set -euo pipefail
cd /var/www/ftadmin

docker compose -f docker-compose.prod.yml exec -T app npx tsx --eval '
(async () => {
  const { query, verifyDbConnection } = await import("./src/lib/db.ts");
  await verifyDbConnection(3, 500);
  const rows = await query("SELECT id, email FROM admin_users ORDER BY id ASC LIMIT ?", [3]);
  console.log("limit_ok", Array.isArray(rows) ? rows.length : rows);
  const blogs = await query("SELECT id, title FROM blog_posts ORDER BY id DESC LIMIT ?", [5]);
  console.log("blogs_limit_ok", Array.isArray(blogs) ? blogs.length : blogs);
  const pkgs = await query(
    `SELECT ap.id FROM add_package ap WHERE ap.status != \"deleted\" ORDER BY ap.updated_at DESC LIMIT ?`,
    [5]
  );
  console.log("packages_limit_ok", Array.isArray(pkgs) ? pkgs.length : pkgs);
})().catch((e) => { console.error(e); process.exit(1); });
'

# Hit list endpoints that previously failed with LIMIT ?
for path in /api/packages /api/blogs /api/suppliers /api/pages /api/enquiries /api/dashboard /api/categories /api/users; do
  code=$(curl -s -o /tmp/out.json -w '%{http_code}' "http://127.0.0.1:4000$path")
  body=$(head -c 120 /tmp/out.json | tr '\n' ' ')
  echo "$path -> $code $body"
done

echo "=== unknown/incorrect in last 2m ==="
docker logs --since 2m ftadmin-app-1 2>&1 | grep -E 'Incorrect arguments|Unknown column' || echo '(none)'
