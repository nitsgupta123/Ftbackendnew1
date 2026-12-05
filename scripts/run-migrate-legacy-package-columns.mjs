import mysql from "mysql2/promise";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { config } from "dotenv";

// .env.local wins over .env so the migration targets the same MySQL port the API uses.
config({ path: ".env.local" });
config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const settings = {
    host: process.env.DB_HOST ?? "localhost",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? "root",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME ?? "fayyaz_new",
    multipleStatements: true,
  };

  console.log(
    `Connecting to MySQL ${settings.host}:${settings.port} (${settings.database})...`
  );
  const connection = await mysql.createConnection(settings);

  try {
    const filename = "migrate-legacy-package-step-columns.sql";
    const sql = fs.readFileSync(path.join(__dirname, filename), "utf8");
    console.log(`Running ${filename}...`);
    await connection.query(sql);

    const [columns] = await connection.query(
      `SELECT COUNT(*) AS total FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'tbl_packages'`,
      [settings.database]
    );
    console.log(`tbl_packages now has ${columns[0].total} columns.`);
    console.log("Legacy package step columns are ready.");
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("Legacy package step columns migration failed:", error.message);
  process.exit(1);
});
