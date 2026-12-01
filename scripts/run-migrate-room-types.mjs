import mysql from "mysql2/promise";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { config } from "dotenv";

// .env.local wins over .env so the migration targets the same MySQL port the API uses.
config({ path: ".env.local" });
config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function runSql(connection, filename) {
  const sqlPath = path.join(__dirname, filename);
  const sql = fs.readFileSync(sqlPath, "utf8");
  console.log(`Running ${filename}...`);
  await connection.query(sql);
}

async function main() {
  const config = {
    host: process.env.DB_HOST ?? "localhost",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? "root",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME ?? "fayyaz_new",
    multipleStatements: true,
  };

  console.log(
    `Connecting to MySQL ${config.host}:${config.port} (${config.database})...`
  );
  const connection = await mysql.createConnection(config);

  try {
    await runSql(connection, "migrate-add-room-types.sql");
    const [rows] = await connection.query(
      "SELECT COUNT(*) AS total FROM tbl_room_types"
    );
    console.log(`Room types table is ready (${rows[0].total} rows).`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("Room types migration failed:", error.message);
  process.exit(1);
});
