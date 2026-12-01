import Fastify from "fastify";
import fjwt from "@fastify/jwt";
import mysql from "mysql2/promise";

const config = {
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME ?? "fayyaz_new",
};

const conn = await mysql.createConnection(config);
const [users] = await conn.query(
  "SELECT id, email, full_name, role FROM admin_users WHERE is_active = 1 AND email_verified = 1 ORDER BY id ASC LIMIT ?",
  [1]
);
await conn.end();

const user = users[0];
if (!user) throw new Error("no admin user");

const app = Fastify();
await app.register(fjwt, { secret: process.env.JWT_SECRET });
const token = app.jwt.sign(
  { sub: String(user.id), email: user.email, name: user.full_name, role: user.role },
  { expiresIn: "10m" }
);
await app.close();

const paths = [
  "/api/dashboard",
  "/api/packages",
  "/api/blogs",
  "/api/suppliers",
  "/api/pages",
  "/api/enquiries",
  "/api/categories",
  "/api/users",
  "/api/permissions/me",
];

for (const path of paths) {
  const res = await fetch(`http://127.0.0.1:4000${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const text = await res.text();
  console.log(`${path} -> ${res.status} ${text.slice(0, 160).replace(/\n/g, " ")}`);
}
