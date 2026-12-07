/**
 * Read-only audit: does every supplier used on a package exist in the supplier directory?
 *
 *   node scripts/check-supplier-directory-coverage.mjs
 *
 * Prints suppliers referenced by packages that are missing from `suppliers`, and
 * packages that name a supplier without linking a directory record (`supplier_id`).
 */
import { config } from "dotenv";
import mysql from "mysql2/promise";

config({ path: ".env.local" });
config();

const DB_NAME = process.env.DB_NAME ?? "fayyaz_new";
const LEGACY_DB = process.env.LEGACY_DB_NAME ?? "fayyaz_new";

const normalize = (value) => (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");

async function columnsLike(connection, table, pattern) {
  const [rows] = await connection.query(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA IN (?, ?) AND TABLE_NAME = ? AND COLUMN_NAME LIKE ?`,
    [DB_NAME, LEGACY_DB, table, pattern]
  );
  return rows.map((row) => row.COLUMN_NAME);
}

async function main() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST ?? "localhost",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? "root",
    password: process.env.DB_PASSWORD ?? "",
    database: DB_NAME,
  });

  try {
    const [directoryRows] = await connection.query(
      "SELECT id, company_name FROM suppliers"
    );
    const directory = new Map();
    for (const row of directoryRows) {
      directory.set(normalize(row.company_name), row.id);
    }
    console.log(`Supplier directory: ${directoryRows.length} record(s)`);

    // Wizard packages keep supplier fields as scalar columns on add_package.
    const [wizardRows] = await connection.query(
      `SELECT id, package_id, status, supplier_id, supplier_name
         FROM add_package
        WHERE supplier_name IS NOT NULL AND TRIM(supplier_name) <> ''
          AND status <> 'deleted'`
    );

    // Legacy catalogue rows use whichever supplier column exists on tbl_packages.
    const legacySupplierColumns = await columnsLike(connection, "tbl_packages", "%supplier%");
    let legacyRows = [];
    if (legacySupplierColumns.length) {
      const column = legacySupplierColumns.includes("supplier_name")
        ? "supplier_name"
        : legacySupplierColumns[0];
      console.log(`Legacy supplier column: tbl_packages.${column}`);
      const [rows] = await connection.query(
        `SELECT id, \`${column}\` AS supplier_name FROM tbl_packages
          WHERE \`${column}\` IS NOT NULL AND TRIM(\`${column}\`) <> ''`
      );
      legacyRows = rows;
    }

    const used = [
      ...wizardRows.map((row) => ({ ...row, source: "add_package" })),
      ...legacyRows.map((row) => ({ ...row, source: "tbl_packages" })),
    ];

    const missing = used.filter((row) => !directory.has(normalize(row.supplier_name)));
    const unlinked = wizardRows.filter(
      (row) => !String(row.supplier_id ?? "").trim() && directory.has(normalize(row.supplier_name))
    );

    console.log(`\nPackages with a supplier name: ${used.length}`);
    console.log(`Distinct names missing from the directory: ${new Set(missing.map((r) => normalize(r.supplier_name))).size}`);
    for (const row of missing) {
      console.log(`  MISSING  [${row.source}#${row.id}] ${row.supplier_name}`);
    }

    console.log(`\nNamed but not linked (supplier_id empty): ${unlinked.length}`);
    for (const row of unlinked) {
      console.log(`  UNLINKED [add_package#${row.id}] ${row.supplier_name}`);
    }

    if (!missing.length && !unlinked.length) {
      console.log("\nOK: every supplier used on a package exists in the directory.");
    }
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("Supplier directory audit failed:", error.message);
  process.exit(1);
});
