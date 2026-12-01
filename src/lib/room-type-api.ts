import { getStoredToken } from "./auth-storage";
import { parseApiResponse } from "./parse-api-response";
import {
  ROOM_TYPES_API_PATH,
  type CreateRoomTypeInput,
  type ListRoomTypesParams,
  type ListRoomTypesResult,
  type RoomTypeRecord,
  type UpdateRoomTypeInput,
} from "./room-type-types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

function requestHeaders(includeJson = false): HeadersInit {
  const headers: Record<string, string> = {};
  const token = getStoredToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (includeJson) headers["Content-Type"] = "application/json";
  return headers;
}

function apiUrl(path = "") {
  return `${API_BASE}${ROOM_TYPES_API_PATH}${path}`;
}

function buildQuery(params: ListRoomTypesParams): string {
  const search = new URLSearchParams();
  if (params.search) search.set("search", params.search);
  if (params.status) search.set("status", params.status);
  if (params.activeOnly) search.set("activeOnly", "true");
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export async function listRoomTypes(params: ListRoomTypesParams = {}) {
  const response = await fetch(apiUrl(buildQuery(params)), {
    cache: "no-store",
    headers: requestHeaders(),
  });
  return parseApiResponse<ListRoomTypesResult>(response);
}

export async function listActiveRoomTypes() {
  return listRoomTypes({ activeOnly: true });
}

export async function createRoomType(input: CreateRoomTypeInput) {
  const response = await fetch(apiUrl(), {
    method: "POST",
    headers: requestHeaders(true),
    body: JSON.stringify(input),
  });
  return parseApiResponse<{ item: RoomTypeRecord }>(response);
}

export async function updateRoomType(id: number, input: UpdateRoomTypeInput) {
  const response = await fetch(apiUrl(`/${id}`), {
    method: "PUT",
    headers: requestHeaders(true),
    body: JSON.stringify(input),
  });
  return parseApiResponse<{ item: RoomTypeRecord }>(response);
}

export async function deleteRoomType(id: number) {
  const response = await fetch(apiUrl(`/${id}`), {
    method: "DELETE",
    headers: requestHeaders(),
  });
  return parseApiResponse<{ ok: boolean }>(response);
}
