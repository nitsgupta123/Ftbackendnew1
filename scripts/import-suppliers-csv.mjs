/**
 * Import the FT vendor/supplier CSV (repo root) into the `suppliers` directory.
 *
 *   node scripts/import-suppliers-csv.mjs --dry-run      # report only, no writes
 *   node scripts/import-suppliers-csv.mjs                # upsert into MySQL
 *   node scripts/import-suppliers-csv.mjs "other.csv"    # custom file path
 *
 * CSV layout (Excel export of "Vendor and Supplier Database"):
 *   col 0 = supplier / company name
 *   col 1 = newline-separated summary block ("Country: …", "Email Address: …")
 *   col 2 = destination / country
 *
 * Existing directory records are matched by company name and updated; new names are
 * inserted. Nothing is deleted, so consultant-entered rows survive a re-import.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { config } from "dotenv";
import mysql from "mysql2/promise";

config({ path: ".env.local" });
config();

const DEFAULT_CSV = "Vendor and Supplier Database -Confidential-.xlsx (1).csv";
const SUMMARY_LABELS = [
  "Date Added/Updated",
  "Country",
  "Active Status",
  "City / Tour Area",
  "Relationship Status",
  "Company Name",
  "Services Offered",
  "Point of Contact Name",
  "Main Point of Contact Name",
  "WhatsApp Number",
  "Email Address",
  "Contact Number",
  "Website",
  "Notes",
  "Problems with Services",
  "Account Details",
  "TC POC for Fixed Departure Package",
  "Relationship Owner",
];

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cur = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (c === '"' && next === '"') {
        cur += '"';
        i += 1;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        cur += c;
      }
      continue;
    }

    if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(cur);
      cur = "";
    } else if (c === "\n") {
      row.push(cur);
      rows.push(row);
      row = [];
      cur = "";
    } else if (c !== "\r") {
      cur += c;
    }
  }

  if (cur.length || row.length) {
    row.push(cur);
    rows.push(row);
  }

  return rows;
}

/** Split the summary block into { label: value }. Continuation lines extend the last label. */
function parseSummary(summary) {
  const parsed = {};
  if (!summary) return parsed;
  let current = null;
  for (const rawLine of summary.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = line.match(/^([A-Za-z][A-Za-z /&]*?):\s*(.*)$/);
    const label = match?.[1]?.trim();
    if (label && SUMMARY_LABELS.includes(label)) {
      current = label;
      parsed[label] = (match?.[2] ?? "").trim();
    } else if (current) {
      parsed[current] = `${parsed[current]}\n${line}`.trim();
    }
  }
  return parsed;
}

function mapStatus(value) {
  const text = (clean(value) ?? "").toLowerCase();
  if (text.includes("do not use") || text.includes("do_not_use")) return "do_not_use";
  if (text.includes("inactive")) return "inactive";
  return "active";
}

function mapRelationship(value) {
  const text = (clean(value) ?? "").toLowerCase().replace(/\s+/g, " ").trim();
  if (!text) return "new";
  if (text.includes("blacklist")) return "blacklisted";
  if (text.includes("with issues")) return "with_issues";
  if (text.includes("under review")) return "under_review";
  if (text.includes("probation")) return "on_probation";
  if (text.includes("excellent")) return "excellent";
  if (text.includes("good")) return "good";
  if (text.includes("average")) return "average";
  if (text.includes("poor")) return "poor";
  if (text.includes("inactive")) return "inactive";
  if (text.includes("new")) return "new";
  return "average";
}

function parseSheetDate(value) {
  const text = clean(value);
  if (!text) return null;

  const dmy = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  }

  const dMonY = text.match(/^(\d{1,2})-([A-Za-z]{3,})-(\d{4})$/);
  if (dMonY) {
    const months = [
      "jan", "feb", "mar", "apr", "may", "jun",
      "jul", "aug", "sep", "oct", "nov", "dec",
    ];
    const month = months.indexOf(dMonY[2].slice(0, 3).toLowerCase());
    if (month >= 0) {
      return `${dMonY[3]}-${String(month + 1).padStart(2, "0")}-${dMonY[1].padStart(2, "0")}`;
    }
  }

  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);

  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

function clean(value) {
  if (value == null) return null;
  const text = String(value)
    .replace(/\uFEFF/g, "")
    .replace(/\r/g, "")
    .trim();
  if (!text || text === "#N/A" || text.toLowerCase() === "na" || text === "-" || text === "—") {
    return null;
  }
  return text;
}

/** Phone lines: drop the WhatsApp marker, keep the number text, join multiples with ", ". */
function normalizeNumbers(value) {
  if (!value) return { all: null, primary: null };
  const numbers = [];
  const whatsapp = [];
  for (const line of value.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const isWhatsapp = trimmed.includes("📱");
    const number = trimmed.replace(/📱/g, "").replace(/\s+/g, " ").trim();
    if (!number) continue;
    numbers.push(number);
    if (isWhatsapp) whatsapp.push(number);
  }
  return {
    all: numbers.length ? numbers.join(", ") : null,
    primary: (whatsapp.length ? whatsapp : numbers)[0] ?? null,
  };
}

function splitEmails(value) {
  if (!value) return [];
  return String(value)
    .split(/[,;]+/)
    .map((email) => email.trim())
    .filter((email) => email.includes("@"));
}

function buildSupplier(row) {
  const company = clean(row[0]);
  if (!company) return null;

  const summary = parseSummary(clean(row[1]) ?? "");
  // Some sheet rows ship without a destination cell — keep them and let the
  // directory owner fill it in rather than losing the supplier.
  const country = clean(summary["Country"]) ?? clean(row[2]) ?? "Unknown";

  const emails = splitEmails(clean(summary["Email Address"]));
  const numbers = normalizeNumbers(clean(summary["Contact Number"]));
  const whatsapp = clean(summary["WhatsApp Number"]) ?? numbers.primary;

  // Extra addresses become additional contacts so the package form fills one row each.
  const additionalContacts = emails.slice(1).map((email) => ({
    name: "",
    email,
    contact_number: "",
  }));

  return {
    company_name: clean(summary["Company Name"]) ?? company,
    country,
    city_tour_area: clean(summary["City / Tour Area"]),
    status: mapStatus(summary["Active Status"]),
    relationship_status: mapRelationship(summary["Relationship Status"]),
    services_offered: clean(summary["Services Offered"]),
    contact_person:
      clean(summary["Point of Contact Name"]) ?? clean(summary["Main Point of Contact Name"]),
    whatsapp_number: whatsapp,
    email_address: emails[0] ?? null,
    contact_number: numbers.all,
    additional_contacts: additionalContacts.length ? JSON.stringify(additionalContacts) : null,
    website: clean(summary["Website"]),
    notes: clean(summary["Notes"]),
    problems_with_services: clean(summary["Problems with Services"]),
    account_details: clean(summary["Account Details"]),
    tc_poc_fixed_departure: clean(summary["TC POC for Fixed Departure Package"]),
    relationship_owner: clean(summary["Relationship Owner"]),
    date_added_updated: parseSheetDate(summary["Date Added/Updated"]),
  };
}

function readSuppliers(csvPath) {
  const absolute = resolve(process.cwd(), csvPath);
  const rows = parseCsv(readFileSync(absolute, "utf8"));
  // Rows 0-2 are the reliability-index header block; supplier data starts at row 3.
  const suppliers = [];
  const skipped = [];
  for (const row of rows.slice(3)) {
    const built = buildSupplier(row);
    if (built) suppliers.push(built);
    else if (clean(row[0])) skipped.push(clean(row[0]));
  }
  return { suppliers, skipped, total: rows.length };
}


async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const csvPath = args.find((arg) => !arg.startsWith("--")) ?? DEFAULT_CSV;

  const { suppliers, skipped, total } = readSuppliers(csvPath);
  const unique = new Map();
  for (const supplier of suppliers) {
    unique.set(supplier.company_name.toLowerCase(), supplier);
  }
  const records = [...unique.values()];

  console.log(`CSV: ${csvPath} (${total} raw rows)`);
  console.log(
    `Parsed suppliers: ${records.length} (duplicate rows merged: ${suppliers.length - records.length})`
  );
  if (skipped.length) {
    console.log(`Skipped rows without name/country: ${skipped.length}`);
    console.log(`  ${skipped.join(" | ")}`);
  }

  if (dryRun) {
    console.log("\nSample:", JSON.stringify(records.slice(0, 2), null, 2));
    return;
  }

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST ?? "localhost",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? "root",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME ?? "fayyaz_new",
  });

  try {
    const [existingRows] = await connection.query("SELECT id, company_name FROM suppliers");
    const existing = new Map(
      existingRows.map((row) => [String(row.company_name).trim().toLowerCase(), row.id])
    );
    console.log(`Existing suppliers in directory: ${existingRows.length}`);

    const columns = [
      "company_name",
      "country",
      "city_tour_area",
      "status",
      "relationship_status",
      "services_offered",
      "contact_person",
      "whatsapp_number",
      "email_address",
      "contact_number",
      "additional_contacts",
      "website",
      "notes",
      "problems_with_services",
      "account_details",
      "tc_poc_fixed_departure",
      "relationship_owner",
      "date_added_updated",
    ];

    let inserted = 0;
    let updated = 0;
    for (const record of records) {
      const values = columns.map((column) => record[column] ?? null);
      const id = existing.get(record.company_name.toLowerCase());

      if (id) {
        await connection.query(
          `UPDATE suppliers SET ${columns.map((column) => `\`${column}\` = ?`).join(", ")},
             updated_by = ? WHERE id = ?`,
          [...values, "csv-import", id]
        );
        updated += 1;
      } else {
        await connection.query(
          `INSERT INTO suppliers (${columns.map((column) => `\`${column}\``).join(", ")},
             created_by, updated_by) VALUES (${columns.map(() => "?").join(", ")}, ?, ?)`,
          [...values, "csv-import", "csv-import"]
        );
        inserted += 1;
      }
    }

    const [countRows] = await connection.query("SELECT COUNT(*) AS total FROM suppliers");
    console.log(`Inserted: ${inserted}, updated: ${updated}`);
    console.log(`Directory total: ${countRows[0].total}`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("Supplier CSV import failed:", error.message);
  process.exit(1);
});

