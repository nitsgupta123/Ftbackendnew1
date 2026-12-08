/**
 * Reads and writes Package Builder steps through their own columns.
 *
 * Nothing here stores JSON: scalar fields map 1:1 to columns on the owner row,
 * repeating data goes to `package_section_*` tables (see package-section-spec).
 */
import type { RowDataPacket } from "mysql2";
import { query, type QueryParam } from "./db";
import type { PackageSectionKey } from "./package-types";
import {
  PACKAGE_SECTION_SPEC_LIST,
  OWNER_TYPE_TEMPLATE,
  SECTION_TABLES,
  TEMPLATE_INCLUDED_STEPS,
  decodeField,
  encodeField,
  type CollectionSpec,
  type ColumnValue,
  type OwnerType,
  type TableSpec,
} from "./package-section-spec";

const TABLE_SPECS = new Map<string, TableSpec>(SECTION_TABLES.map((spec) => [spec.table, spec]));

const EMPTY_TABLE: TableSpec = { table: "", indexColumns: [], columns: [], constants: {} };

type ChildRows = Map<string, RowDataPacket[]>;

function toIndex(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function rowMatches(
  spec: CollectionSpec,
  ancestors: Record<string, number>,
  row: RowDataPacket,
  tableSpec: TableSpec
): boolean {
  for (const column of tableSpec.indexColumns) {
    // The row's own index is its position, not a parent key.
    if (column === spec.indexColumn) continue;
    const expected = ancestors[column] ?? null;
    if (expected !== toIndex(row[column])) return false;
  }
  for (const [column, value] of Object.entries(spec.constants ?? {})) {
    if (String(row[column] ?? "") !== value) return false;
  }
  return true;
}

function assignPath(target: Record<string, unknown>, path: string[], value: unknown): void {
  if (!path.length) return;
  let cursor = target;
  for (const key of path.slice(0, -1)) {
    const next = cursor[key];
    if (!next || typeof next !== "object" || Array.isArray(next)) {
      cursor[key] = {};
    }
    cursor = cursor[key] as Record<string, unknown>;
  }
  cursor[path[path.length - 1]] = value;
}

function readPath(source: unknown, path: string[]): unknown {
  let cursor = source;
  for (const key of path) {
    if (!cursor || typeof cursor !== "object") return undefined;
    cursor = (cursor as Record<string, unknown>)[key];
  }
  return cursor;
}

function hydrateCollection(
  spec: CollectionSpec,
  ancestors: Record<string, number>,
  childRows: ChildRows
): Record<string, unknown>[] {
  const tableSpec = TABLE_SPECS.get(spec.table) ?? EMPTY_TABLE;
  const rows = (childRows.get(spec.table) ?? []).filter((row) =>
    rowMatches(spec, ancestors, row, tableSpec)
  );
  if (!rows.length) return [];

  rows.sort(
    (a, b) => (toIndex(a[spec.indexColumn]) ?? 0) - (toIndex(b[spec.indexColumn]) ?? 0)
  );

  return rows.map((row) => {
    const item: Record<string, unknown> = {};
    for (const field of spec.fields) {
      item[field.key] = decodeField(field.type, row[field.column]);
    }
    const index = toIndex(row[spec.indexColumn]) ?? 0;
    const nested = { ...ancestors, [spec.indexColumn]: index };
    for (const child of spec.collections ?? []) {
      assignPath(item, child.path, hydrateCollection(child, nested, childRows));
    }
    return item;
  });
}

function hydrateSection(
  section: PackageSectionKey,
  row: Record<string, unknown>,
  childRows: ChildRows
): unknown {
  const spec = PACKAGE_SECTION_SPEC_LIST.find((entry) => entry.section === section);
  if (!spec) return null;

  const hasScalars = spec.scalars.some(
    (field) => row[field.column] !== null && row[field.column] !== undefined
  );
  const collections = (spec.collections ?? []).map((collection) => ({
    collection,
    items: hydrateCollection(collection, {}, childRows),
  }));
  const hasChildren = collections.some((entry) => entry.items.length > 0);
  if (!hasScalars && !hasChildren) return null;

  if (spec.collections?.length === 1 && spec.collections[0].path.length === 0) {
    return collections[0].items;
  }

  const value: Record<string, unknown> = {};
  for (const field of spec.scalars) {
    value[field.key] = decodeField(field.type, row[field.column]);
  }
  for (const { collection, items } of collections) {
    assignPath(value, collection.path, items);
  }
  return value;
}

/** Rebuild every step object from the owner row plus its child rows. */
export function hydrateSections(
  row: Record<string, unknown>,
  childRows: ChildRows = new Map()
): Record<PackageSectionKey, unknown> {
  const sections = {} as Record<PackageSectionKey, unknown>;
  for (const spec of PACKAGE_SECTION_SPEC_LIST) {
    sections[spec.section] = hydrateSection(spec.section, row, childRows);
  }
  return sections;
}

/** Load child rows for many owners at once (one query per table). */
export async function loadChildRows(
  ownerType: OwnerType,
  ownerIds: number[],
  tables: string[] = SECTION_TABLES.map((spec) => spec.table)
): Promise<Map<number, ChildRows>> {
  const result = new Map<number, ChildRows>();
  if (!ownerIds.length) return result;

  const placeholders = ownerIds.map(() => "?").join(", ");
  await Promise.all(
    tables.map(async (table) => {
      const rows = await query<RowDataPacket[]>(
        `SELECT * FROM ${table} WHERE owner_type = ? AND owner_id IN (${placeholders})`,
        [ownerType, ...ownerIds]
      );
      for (const row of rows) {
        const ownerId = Number(row.owner_id);
        let byTable = result.get(ownerId);
        if (!byTable) {
          byTable = new Map();
          result.set(ownerId, byTable);
        }
        const list = byTable.get(table) ?? [];
        list.push(row);
        byTable.set(table, list);
      }
    })
  );

  return result;
}

export interface SectionWrite {
  columns: Record<string, ColumnValue>;
  tables: string[];
  rows: Map<string, Record<string, ColumnValue>[]>;
}

function pushRow(
  rows: Map<string, Record<string, ColumnValue>[]>,
  table: string,
  row: Record<string, ColumnValue>
): void {
  const list = rows.get(table);
  if (list) list.push(row);
  else rows.set(table, [row]);
}

function walkCollection(
  spec: CollectionSpec,
  parentValue: unknown,
  ancestors: Record<string, number>,
  rows: Map<string, Record<string, ColumnValue>[]>
): void {
  const items = spec.path.length ? readPath(parentValue, spec.path) : parentValue;
  if (!Array.isArray(items)) return;

  items.forEach((item, index) => {
    const row: Record<string, ColumnValue> = { ...ancestors };
    row[spec.indexColumn] = index;
    for (const [column, value] of Object.entries(spec.constants ?? {})) {
      row[column] = value;
    }
    const source = (item ?? {}) as Record<string, unknown>;
    for (const field of spec.fields) {
      row[field.column] = encodeField(field.type, source[field.key]);
    }
    pushRow(rows, spec.table, row);

    const nested = { ...ancestors, [spec.indexColumn]: index };
    for (const child of spec.collections ?? []) {
      walkCollection(child, item, nested, rows);
    }
  });
}

/** Register a collection and every nested collection so all tables get written. */
function addCollectionTables(spec: CollectionSpec, tables: Set<string>): void {
  tables.add(spec.table);
  for (const child of spec.collections ?? []) addCollectionTables(child, tables);
}

/** Turn the incoming step payloads into column values and child rows. */
export function flattenSections(input: object): SectionWrite {
  const source = input as Record<string, unknown>;
  const columns: Record<string, ColumnValue> = {};
  const rows = new Map<string, Record<string, ColumnValue>[]>();
  const tables = new Set<string>();

  for (const spec of PACKAGE_SECTION_SPEC_LIST) {
    if (!(spec.section in source)) continue;
    const value = source[spec.section];
    const section = (value ?? {}) as Record<string, unknown>;

    for (const field of spec.scalars) {
      columns[field.column] = encodeField(field.type, value === null ? null : section[field.key]);
    }

    for (const collection of spec.collections ?? []) {
      addCollectionTables(collection, tables);
      walkCollection(collection, value, {}, rows);
    }
  }

  return { columns, tables: Array.from(tables), rows };
}

/** True when the payload touches at least one builder step. */
export function hasSectionValues(input: object): boolean {
  const source = input as Record<string, unknown>;
  return PACKAGE_SECTION_SPEC_LIST.some((spec) => spec.section in source);
}

/** Persist the provided steps: scalar columns on the owner row, rows in child tables. */
export async function writeSections(
  ownerTable: string,
  ownerType: OwnerType,
  ownerId: number,
  input: object
): Promise<void> {
  const write = flattenSections(input);
  const columnNames = Object.keys(write.columns);

  if (columnNames.length) {
    const sets = columnNames.map((column) => `${column} = ?`).join(", ");
    const values: QueryParam[] = columnNames.map((column) => write.columns[column]);
    values.push(ownerId);
    await query(`UPDATE ${ownerTable} SET ${sets} WHERE id = ?`, values);
  }

  for (const table of write.tables) {
    await query(`DELETE FROM ${table} WHERE owner_type = ? AND owner_id = ?`, [ownerType, ownerId]);

    const tableRows = write.rows.get(table) ?? [];
    if (!tableRows.length) continue;

    const columnSet = new Set<string>();
    for (const row of tableRows) {
      for (const column of Object.keys(row)) columnSet.add(column);
    }
    const dataColumns = Array.from(columnSet);
    const insertColumns = ["owner_type", "owner_id", ...dataColumns];
    const tuple = `(${insertColumns.map(() => "?").join(", ")})`;
    const params: QueryParam[] = [];
    for (const row of tableRows) {
      params.push(ownerType, ownerId);
      for (const column of dataColumns) params.push(row[column] ?? null);
    }

    await query(
      `INSERT INTO ${table} (${insertColumns.join(", ")}) VALUES ${tableRows
        .map(() => tuple)
        .join(", ")}`,
      params
    );
  }
}

/** Replace the step numbers a template applies. */
export async function writeIncludedSteps(ownerId: number, steps: number[]): Promise<void> {
  const table = TEMPLATE_INCLUDED_STEPS.table;
  await query(`DELETE FROM ${table} WHERE owner_type = ? AND owner_id = ?`, [
    OWNER_TYPE_TEMPLATE,
    ownerId,
  ]);
  if (!steps.length) return;
  const values = steps.map(() => "(?, ?, ?, ?)").join(", ");
  const params: QueryParam[] = steps.flatMap((step, index) => [
    OWNER_TYPE_TEMPLATE,
    ownerId,
    index,
    step,
  ]);
  await query(
    `INSERT INTO ${table} (owner_type, owner_id, ${TEMPLATE_INCLUDED_STEPS.indexColumn}, step)
      VALUES ${values}`,
    params
  );
}

/** Step numbers per template id. */
export async function loadIncludedSteps(ownerIds: number[]): Promise<Map<number, number[]>> {
  const result = new Map<number, number[]>();
  if (!ownerIds.length) return result;
  const placeholders = ownerIds.map(() => "?").join(", ");
  const rows = await query<RowDataPacket[]>(
    `SELECT owner_id, step FROM ${TEMPLATE_INCLUDED_STEPS.table}
      WHERE owner_type = ? AND owner_id IN (${placeholders})
      ORDER BY ${TEMPLATE_INCLUDED_STEPS.indexColumn} ASC`,
    [OWNER_TYPE_TEMPLATE, ...ownerIds]
  );
  for (const row of rows) {
    const ownerId = Number(row.owner_id);
    const step = Number(row.step);
    if (!Number.isFinite(step)) continue;
    const list = result.get(ownerId) ?? [];
    list.push(step);
    result.set(ownerId, list);
  }
  return result;
}

/** Remove every child row owned by a deleted package or template. */
export async function deleteOwnerRows(ownerType: OwnerType, ownerIds: number[]): Promise<void> {
  if (!ownerIds.length) return;
  const placeholders = ownerIds.map(() => "?").join(", ");
  for (const spec of SECTION_TABLES) {
    await query(
      `DELETE FROM ${spec.table} WHERE owner_type = ? AND owner_id IN (${placeholders})`,
      [ownerType, ...ownerIds]
    );
  }
}



