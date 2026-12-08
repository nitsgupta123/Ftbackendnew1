/**
 * Replaces every Package Builder JSON column with real columns.
 *
 *   add_package / package_templates  -> one column per step field
 *                                    -> package_section_* child tables
 *   package_ai_seo                   -> distances/faqs child tables + typed columns
 *
 * Safe to re-run: columns and tables are created only when missing, existing
 * JSON data is backfilled once, then the JSON columns are dropped.
 */
import mysql from "mysql2/promise";
import { config } from "dotenv";
import {
  ALL_SCALAR_FIELDS,
  OWNER_TABLES,
  SECTION_TABLES,
  TEMPLATE_INCLUDED_STEPS,
  sqlType,
  type OwnerType,
  type TableSpec,
} from "../src/lib/package-section-spec";
import { flattenSections } from "../src/lib/package-section-store";

config({ path: ".env.local" });
config();

const OWNER_TYPES: Record<string, OwnerType> = {
  add_package: "package",
  package_templates: "template",
};

const SECTION_JSON_COLUMNS = [
  "supplier_source",
  "package_basics",
  "media_frontend",
  "pricing",
  "itinerary",
  "hotels",
  "inclusions",
  "booking_policy",
  "consultant_view",
  "supplier_quote_tool",
  "frontend_faqs",
  "sales_ads_assets",
  "seo",
  "review_publish",
];

type Conn = mysql.Connection;

async function columnExists(conn: Conn, db: string, table: string, column: string): Promise<boolean> {
  const [rows] = await conn.query<mysql.RowDataPacket[]>(
    `SELECT 1 FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
    [db, table, column]
  );
  return rows.length > 0;
}

async function tableExists(conn: Conn, db: string, table: string): Promise<boolean> {
  const [rows] = await conn.query<mysql.RowDataPacket[]>(
    `SELECT 1 FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? LIMIT 1`,
    [db, table]
  );
  return rows.length > 0;
}

function parseJson(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === "object" && !Buffer.isBuffer(value)) return value;
  const raw = Buffer.isBuffer(value) ? value.toString("utf8") : String(value);
  if (!raw.trim()) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function addOwnerColumns(conn: Conn, db: string, table: string): Promise<number> {
  let added = 0;
  for (const field of ALL_SCALAR_FIELDS) {
    if (await columnExists(conn, db, table, field.column)) continue;
    await conn.query(`ALTER TABLE ${table} ADD COLUMN ${field.column} ${sqlType(field.type)}`);
    added += 1;
  }
  return added;
}

/** Child tables keep their rows, but new spec columns must still be added. */
async function syncChildColumns(conn: Conn, spec: TableSpec): Promise<number> {
  const [rows] = await conn.query<mysql.RowDataPacket[]>(
    `SELECT COLUMN_NAME AS column_name FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [spec.table]
  );
  const existing = new Set(rows.map((row) => String(row.column_name).toLowerCase()));
  let added = 0;

  const add = async (column: string, ddl: string) => {
    if (existing.has(column.toLowerCase())) return;
    await conn.query(`ALTER TABLE ${spec.table} ADD COLUMN ${column} ${ddl}`);
    added += 1;
  };

  for (const column of spec.indexColumns) await add(column, "INT UNSIGNED NULL");
  for (const column of Object.keys(spec.constants)) await add(column, "VARCHAR(40) NULL");
  for (const field of spec.columns) await add(field.column, sqlType(field.type));
  return added;
}

async function createChildTables(conn: Conn): Promise<{ created: number; columnsAdded: number }> {
  let created = 0;
  let columnsAdded = 0;
  for (const spec of SECTION_TABLES) {
    const [exists] = await conn.query<mysql.RowDataPacket[]>(
      `SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? LIMIT 1`,
      [spec.table]
    );
    const indexColumns = spec.indexColumns.map((column) => `${column} INT UNSIGNED NULL`);
    const constantColumns = Object.keys(spec.constants).map(
      (column) => `${column} VARCHAR(40) NULL`
    );
    const dataColumns = spec.columns.map((field) => `${field.column} ${sqlType(field.type)}`);
    const columns = [
      "id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT",
      "owner_type ENUM('package','template') NOT NULL",
      "owner_id BIGINT UNSIGNED NOT NULL",
      ...indexColumns,
      ...constantColumns,
      ...dataColumns,
      "PRIMARY KEY (id)",
      "KEY idx_owner (owner_type, owner_id)",
      `KEY idx_owner_index (owner_type, owner_id${spec.indexColumns
        .map((column) => `, ${column}`)
        .join("")})`,
    ];
    await conn.query(
      `CREATE TABLE IF NOT EXISTS ${spec.table} (
        ${columns.join(",\n        ")}
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    );
    if (!exists.length) created += 1;
    columnsAdded += await syncChildColumns(conn, spec);
  }
  return { created, columnsAdded };
}

async function backfillOwner(conn: Conn, db: string, table: string, ownerType: OwnerType) {
  const jsonColumns: string[] = [];
  for (const column of SECTION_JSON_COLUMNS) {
    if (await columnExists(conn, db, table, column)) jsonColumns.push(column);
  }
  const hasIncludedSteps = await columnExists(conn, db, table, "included_steps");
  if (!jsonColumns.length && !hasIncludedSteps) return 0;

  const selectColumns = ["id", ...jsonColumns, ...(hasIncludedSteps ? ["included_steps"] : [])];
  const [rows] = await conn.query<mysql.RowDataPacket[]>(
    `SELECT ${selectColumns.join(", ")} FROM ${table}`
  );

  let migrated = 0;
  for (const row of rows) {
    const ownerId = Number(row.id);
    const input: Record<string, unknown> = {};

    for (const column of jsonColumns) {
      const parsed = parseJson(row[column]);
      if (parsed === null) continue;
      input[column] = column === "hotels" && Array.isArray(parsed) ? { entries: parsed } : parsed;
    }

    const includedSteps = hasIncludedSteps ? parseJson(row.included_steps) : null;
    if (!Object.keys(input).length && !Array.isArray(includedSteps)) continue;

    const write = flattenSections(input);
    const columnNames = Object.keys(write.columns);
    if (columnNames.length) {
      await conn.query(
        `UPDATE ${table} SET ${columnNames
          .map((column) => `${column} = ?`)
          .join(", ")} WHERE id = ?`,
        [...columnNames.map((column) => write.columns[column]), ownerId]
      );
    }

    for (const childTable of write.tables) {
      await conn.query(`DELETE FROM ${childTable} WHERE owner_type = ? AND owner_id = ?`, [
        ownerType,
        ownerId,
      ]);
      const tableRows = write.rows.get(childTable) ?? [];
      if (!tableRows.length) continue;
      const columnSet = new Set<string>();
      for (const tableRow of tableRows) {
        for (const column of Object.keys(tableRow)) columnSet.add(column);
      }
      const dataColumns = Array.from(columnSet);
      const insertColumns = ["owner_type", "owner_id", ...dataColumns];
      const params: unknown[] = [];
      for (const tableRow of tableRows) {
        params.push(ownerType, ownerId);
        for (const column of dataColumns) params.push(tableRow[column] ?? null);
      }
      await conn.query(
        `INSERT INTO ${childTable} (${insertColumns.join(", ")}) VALUES ${tableRows
          .map(() => `(${insertColumns.map(() => "?").join(", ")})`)
          .join(", ")}`,
        params
      );
    }

    if (Array.isArray(includedSteps)) {
      const steps = includedSteps
        .map((step) => Number(step))
        .filter((step) => Number.isFinite(step));
      await conn.query(
        `DELETE FROM ${TEMPLATE_INCLUDED_STEPS.table} WHERE owner_type = ? AND owner_id = ?`,
        [ownerType, ownerId]
      );
      if (steps.length) {
        await conn.query(
          `INSERT INTO ${TEMPLATE_INCLUDED_STEPS.table}
             (owner_type, owner_id, ${TEMPLATE_INCLUDED_STEPS.indexColumn}, step)
           VALUES ${steps.map(() => "(?, ?, ?, ?)").join(", ")}`,
          steps.flatMap((step, index) => [ownerType, ownerId, index, step])
        );
      }
    }

    migrated += 1;
  }

  return migrated;
}

async function dropJsonColumns(conn: Conn, db: string, table: string): Promise<string[]> {
  const dropped: string[] = [];
  for (const column of [...SECTION_JSON_COLUMNS, "included_steps"]) {
    if (!(await columnExists(conn, db, table, column))) continue;
    await conn.query(`ALTER TABLE ${table} DROP COLUMN ${column}`);
    dropped.push(column);
  }
  return dropped;
}

/** `package_ai_seo` kept three JSON blobs; distances and FAQs become rows. */
async function migrateAiSeo(conn: Conn, db: string) {
  if (!(await tableExists(conn, db, "package_ai_seo"))) return 0;

  await conn.query(`CREATE TABLE IF NOT EXISTS package_ai_seo_distances (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    package_slug VARCHAR(255) NOT NULL,
    sort_order INT UNSIGNED NOT NULL DEFAULT 0,
    label VARCHAR(160) NULL,
    distance_text TEXT NULL,
    PRIMARY KEY (id),
    KEY idx_slug (package_slug)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await conn.query(`CREATE TABLE IF NOT EXISTS package_ai_seo_faqs (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    package_slug VARCHAR(255) NOT NULL,
    sort_order INT UNSIGNED NOT NULL DEFAULT 0,
    question TEXT NULL,
    answer LONGTEXT NULL,
    PRIMARY KEY (id),
    KEY idx_slug (package_slug)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  for (const column of ["structured_data_type", "structured_data_context"]) {
    if (await columnExists(conn, db, "package_ai_seo", column)) continue;
    await conn.query(`ALTER TABLE package_ai_seo ADD COLUMN ${column} VARCHAR(255) NULL`);
  }

  const hasDistances = await columnExists(conn, db, "package_ai_seo", "distances_json");
  const hasFaqs = await columnExists(conn, db, "package_ai_seo", "faqs_json");
  const hasStructured = await columnExists(conn, db, "package_ai_seo", "seo_structured_data");
  if (!hasDistances && !hasFaqs && !hasStructured) return 0;

  const selectColumns = [
    "package_slug",
    ...(hasDistances ? ["distances_json"] : []),
    ...(hasFaqs ? ["faqs_json"] : []),
    ...(hasStructured ? ["seo_structured_data"] : []),
  ];
  const [rows] = await conn.query<mysql.RowDataPacket[]>(
    `SELECT ${selectColumns.join(", ")} FROM package_ai_seo`
  );

  for (const row of rows) {
    const slug = String(row.package_slug ?? "");
    if (!slug) continue;

    const distances = hasDistances ? parseJson(row.distances_json) : null;
    if (Array.isArray(distances)) {
      const items = distances.filter(
        (item): item is Record<string, unknown> => !!item && typeof item === "object"
      );
      await conn.query(`DELETE FROM package_ai_seo_distances WHERE package_slug = ?`, [slug]);
      if (items.length) {
        await conn.query(
          `INSERT INTO package_ai_seo_distances (package_slug, sort_order, label, distance_text)
           VALUES ${items.map(() => "(?, ?, ?, ?)").join(", ")}`,
          items.flatMap((item, index) => [
            slug,
            index,
            item.label == null ? null : String(item.label),
            item.value == null ? null : String(item.value),
          ])
        );
      }
    }

    const faqs = hasFaqs ? parseJson(row.faqs_json) : null;
    if (Array.isArray(faqs)) {
      const items = faqs.filter(
        (item): item is Record<string, unknown> => !!item && typeof item === "object"
      );
      await conn.query(`DELETE FROM package_ai_seo_faqs WHERE package_slug = ?`, [slug]);
      if (items.length) {
        await conn.query(
          `INSERT INTO package_ai_seo_faqs (package_slug, sort_order, question, answer)
           VALUES ${items.map(() => "(?, ?, ?, ?)").join(", ")}`,
          items.flatMap((item, index) => [
            slug,
            index,
            item.q == null ? null : String(item.q),
            item.a == null ? null : String(item.a),
          ])
        );
      }
    }

    const structured = hasStructured ? parseJson(row.seo_structured_data) : null;
    if (structured && typeof structured === "object") {
      const graph = structured as Record<string, unknown>;
      await conn.query(
        `UPDATE package_ai_seo SET structured_data_type = ?, structured_data_context = ?
          WHERE package_slug = ?`,
        [
          graph["@type"] == null ? null : String(graph["@type"]),
          graph["@context"] == null ? null : String(graph["@context"]),
          slug,
        ]
      );
    }
  }

  for (const column of ["distances_json", "faqs_json", "seo_structured_data"]) {
    if (await columnExists(conn, db, "package_ai_seo", column)) {
      await conn.query(`ALTER TABLE package_ai_seo DROP COLUMN ${column}`);
    }
  }

  return rows.length;
}

async function main() {
  const settings = {
    host: process.env.DB_HOST ?? "localhost",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? "root",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME ?? "fayyaz_new",
  };
  const db = settings.database;

  console.log(`Connecting to MySQL ${settings.host}:${settings.port} (${db})...`);
  const conn = await mysql.createConnection(settings);

  try {
    const { created, columnsAdded } = await createChildTables(conn);
    console.log(
      `package_section_* tables ready (${created} created, ${columnsAdded} child columns added).`
    );

    for (const table of OWNER_TABLES) {
      if (!(await tableExists(conn, db, table))) {
        console.log(`${table} does not exist, skipping.`);
        continue;
      }
      const added = await addOwnerColumns(conn, db, table);
      const migrated = await backfillOwner(conn, db, table, OWNER_TYPES[table]);
      const dropped = await dropJsonColumns(conn, db, table);
      console.log(
        `${table}: +${added} columns, ${migrated} rows backfilled, dropped ${
          dropped.length ? dropped.join(", ") : "nothing"
        }`
      );
    }

    const aiSeoRows = await migrateAiSeo(conn, db);
    console.log(`package_ai_seo: ${aiSeoRows} rows migrated to columns.`);

    const [jsonLeft] = await conn.query<mysql.RowDataPacket[]>(
      `SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = ? AND DATA_TYPE = 'json' ORDER BY TABLE_NAME, ORDINAL_POSITION`,
      [db]
    );
    console.log(
      jsonLeft.length
        ? `Remaining JSON columns: ${jsonLeft
            .map((row) => `${row.TABLE_NAME}.${row.COLUMN_NAME}`)
            .join(", ")}`
        : "No JSON columns left in this schema."
    );
  } finally {
    await conn.end();
  }
}

main().catch((error) => {
  console.error("Package section column migration failed:", error.message);
  process.exit(1);
});



