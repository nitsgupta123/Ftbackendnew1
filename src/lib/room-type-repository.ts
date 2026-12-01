import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { PackageAuditContext } from "./audit-context";
import { query } from "./db";
import {
  ROOM_TYPES_TABLE,
  type CreateRoomTypeInput,
  type ListRoomTypesParams,
  type ListRoomTypesResult,
  type RoomTypeFlag,
  type RoomTypeRecord,
  type RoomTypeStatus,
  type UpdateRoomTypeInput,
} from "./room-type-types";

function toIso(value: unknown): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

function toFlag(value: unknown, fallback: RoomTypeFlag): RoomTypeFlag {
  return value === "yes" || value === "no" || value === "on_request" ? value : fallback;
}

function parseRow(row: RowDataPacket): RoomTypeRecord {
  return {
    id: Number(row.id),
    name: String(row.name),
    max_adults: Number(row.max_adults),
    max_children: Number(row.max_children),
    max_occupancy: Number(row.max_occupancy),
    room_size: row.room_size ?? null,
    bed_configuration: row.bed_configuration ?? null,
    connecting_rooms: toFlag(row.connecting_rooms, "on_request"),
    child_sharing_bed: toFlag(row.child_sharing_bed, "yes"),
    single_supplement: toFlag(row.single_supplement, "no"),
    description: row.description ?? null,
    display_order: Number(row.display_order),
    status: (row.status === "inactive" ? "inactive" : "active") as RoomTypeStatus,
    created_by: row.created_by ?? null,
    updated_by: row.updated_by ?? null,
    created_at: toIso(row.created_at),
    updated_at: toIso(row.updated_at),
  };
}

async function isNameTaken(name: string, excludeId?: number): Promise<boolean> {
  const sql = excludeId
    ? `SELECT id FROM ${ROOM_TYPES_TABLE} WHERE LOWER(name) = LOWER(?) AND id != ? LIMIT 1`
    : `SELECT id FROM ${ROOM_TYPES_TABLE} WHERE LOWER(name) = LOWER(?) LIMIT 1`;
  const rows = await query<RowDataPacket[]>(sql, excludeId ? [name, excludeId] : [name]);
  return rows.length > 0;
}

export async function listRoomTypes(
  params: ListRoomTypesParams = {}
): Promise<ListRoomTypesResult> {
  const where: string[] = [];
  const values: (string | number)[] = [];

  if (params.search?.trim()) {
    where.push("name LIKE ?");
    values.push(`%${params.search.trim()}%`);
  }
  if (params.activeOnly) {
    where.push("status = 'active'");
  } else if (params.status && params.status !== "all") {
    where.push("status = ?");
    values.push(params.status);
  }

  const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const rows = await query<RowDataPacket[]>(
    `SELECT * FROM ${ROOM_TYPES_TABLE} ${clause} ORDER BY display_order ASC, name ASC`,
    values
  );
  const items = rows.map(parseRow);
  return { items, total: items.length };
}

export async function getRoomTypeById(id: number): Promise<RoomTypeRecord | null> {
  const rows = await query<RowDataPacket[]>(
    `SELECT * FROM ${ROOM_TYPES_TABLE} WHERE id = ? LIMIT 1`,
    [id]
  );
  return rows.length ? parseRow(rows[0]) : null;
}

export async function createRoomType(
  input: CreateRoomTypeInput,
  audit: PackageAuditContext
): Promise<RoomTypeRecord> {
  const name = input.name.trim();
  if (await isNameTaken(name)) {
    throw new Error(`A room type named "${name}" already exists`);
  }

  const result = await query<ResultSetHeader>(
    `INSERT INTO ${ROOM_TYPES_TABLE}
      (name, max_adults, max_children, max_occupancy, room_size, bed_configuration,
       connecting_rooms, child_sharing_bed, single_supplement, description,
       display_order, status, created_by, updated_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      name,
      input.max_adults ?? 2,
      input.max_children ?? 0,
      input.max_occupancy ?? 2,
      input.room_size ?? null,
      input.bed_configuration ?? null,
      input.connecting_rooms ?? "on_request",
      input.child_sharing_bed ?? "yes",
      input.single_supplement ?? "no",
      input.description ?? null,
      input.display_order ?? 0,
      input.status ?? "active",
      audit.user,
      audit.user,
    ]
  );

  const created = await getRoomTypeById(Number(result.insertId));
  if (!created) throw new Error("Room type could not be reloaded after insert");
  return created;
}

export async function updateRoomType(
  id: number,
  input: UpdateRoomTypeInput,
  audit: PackageAuditContext
): Promise<RoomTypeRecord | null> {
  const existing = await getRoomTypeById(id);
  if (!existing) return null;

  if (input.name !== undefined) {
    const name = input.name.trim();
    if (await isNameTaken(name, id)) {
      throw new Error(`A room type named "${name}" already exists`);
    }
  }

  const next = {
    name: input.name?.trim() ?? existing.name,
    max_adults: input.max_adults ?? existing.max_adults,
    max_children: input.max_children ?? existing.max_children,
    max_occupancy: input.max_occupancy ?? existing.max_occupancy,
    room_size: input.room_size === undefined ? existing.room_size : input.room_size,
    bed_configuration:
      input.bed_configuration === undefined
        ? existing.bed_configuration
        : input.bed_configuration,
    connecting_rooms: input.connecting_rooms ?? existing.connecting_rooms,
    child_sharing_bed: input.child_sharing_bed ?? existing.child_sharing_bed,
    single_supplement: input.single_supplement ?? existing.single_supplement,
    description: input.description === undefined ? existing.description : input.description,
    display_order: input.display_order ?? existing.display_order,
    status: input.status ?? existing.status,
  };

  await query<ResultSetHeader>(
    `UPDATE ${ROOM_TYPES_TABLE} SET
       name = ?, max_adults = ?, max_children = ?, max_occupancy = ?,
       room_size = ?, bed_configuration = ?, connecting_rooms = ?,
       child_sharing_bed = ?, single_supplement = ?, description = ?,
       display_order = ?, status = ?, updated_by = ?
     WHERE id = ?`,
    [
      next.name,
      next.max_adults,
      next.max_children,
      next.max_occupancy,
      next.room_size,
      next.bed_configuration,
      next.connecting_rooms,
      next.child_sharing_bed,
      next.single_supplement,
      next.description,
      next.display_order,
      next.status,
      audit.user,
      id,
    ]
  );

  return getRoomTypeById(id);
}

export async function deleteRoomType(id: number): Promise<boolean> {
  const result = await query<ResultSetHeader>(
    `DELETE FROM ${ROOM_TYPES_TABLE} WHERE id = ?`,
    [id]
  );
  return result.affectedRows > 0;
}
