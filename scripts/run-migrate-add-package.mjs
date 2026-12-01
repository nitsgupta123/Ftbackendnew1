import { config } from "dotenv";
import mysql from "mysql2/promise";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

config({ path: ".env.local" });
config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const connectionConfig = {
    host: process.env.DB_HOST ?? "localhost",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? "root",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME ?? "fayyaz_new",
    multipleStatements: true,
  };

  console.log(`Connecting to MySQL ${connectionConfig.host}:${connectionConfig.port} (${connectionConfig.database})...`);
  const connection = await mysql.createConnection(connectionConfig);

  try {
    const sqlPath = path.join(__dirname, "migrate-add-add-package.sql");
    const sql = fs.readFileSync(sqlPath, "utf8");
    console.log("Running migrate-add-add-package.sql...");
    await connection.query(sql);

    const [rows] = await connection.query(
      `SELECT COUNT(*) AS cnt FROM information_schema.tables
       WHERE table_schema = ? AND table_name = 'add_package'`,
      [connectionConfig.database]
    );
    if (!rows[0]?.cnt) {
      throw new Error("add_package was not created");
    }

    console.log(`add_package table is ready in ${connectionConfig.database}.`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("add_package migration failed:", error.message);
  process.exit(1);
});
