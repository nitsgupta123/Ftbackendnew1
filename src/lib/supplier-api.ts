import type {
  CreateSupplierInput,
  ListSuppliersParams,
  ListSuppliersResult,
  SupplierRecord,
  SuppliersStats,
  UpdateSupplierInput,
} from "./supplier-types";
import { AUDIT_USER_HEADER } from "./audit-context";
import { getStoredToken, getStoredUser } from "./auth-storage";
import { parseApiResponse } from "./parse-api-response";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

function apiUrl(path: string) {
  return `${API_BASE}${path}`;
}

function requestHeaders(includeJson = false): HeadersInit {
  const headers: Record<string, string> = {};
  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const user = getStoredUser();
  if (user?.fullName) {
    headers[AUDIT_USER_HEADER] = user.fullName;
  }
  if (includeJson) {
    headers["Content-Type"] = "application/json";
  }
  return headers;
}

function buildQuery(params: ListSuppliersParams): string {
  const search = new URLSearchParams();
  if (params.search) search.set("search", params.search);
  if (params.status) search.set("status", params.status);
  if (params.relationship_status) search.set("relationship_status", params.relationship_status);
  if (params.country) search.set("country", params.country);
  if (params.sort) search.set("sort", params.sort);
  if (params.order) search.set("order", params.order);
  if (params.page) search.set("page", String(params.page));
  if (params.limit) search.set("limit", String(params.limit));
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export async function listSuppliers(
  params: ListSuppliersParams = {}
): Promise<ListSuppliersResult> {
  const response = await fetch(apiUrl(`/api/suppliers${buildQuery(params)}`), {
    cache: "no-store",
    headers: requestHeaders(),
  });
  return parseApiResponse<ListSuppliersResult>(response);
}

/**
 * Fetch every supplier matching the filters, walking pages internally because the
 * API caps a single page at 100 rows. Used by dropdowns/pickers that must list the
 * whole directory instead of a first page.
 */
export async function listAllSuppliers(
  params: Omit<ListSuppliersParams, "page" | "limit"> = {}
): Promise<SupplierRecord[]> {
  const pageSize = 100;
  const first = await listSuppliers({ ...params, page: 1, limit: pageSize });
  const suppliers = [...(first.suppliers ?? [])];
  const totalPages = first.totalPages ?? 1;

  if (totalPages > 1) {
    const remaining = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_unused, index) =>
        listSuppliers({ ...params, page: index + 2, limit: pageSize })
      )
    );
    for (const result of remaining) {
      suppliers.push(...(result.suppliers ?? []));
    }
  }

  return suppliers;
}

export async function getSuppliersStats(): Promise<SuppliersStats> {
  const response = await fetch(apiUrl("/api/suppliers/stats"), {
    cache: "no-store",
    headers: requestHeaders(),
  });
  return parseApiResponse<SuppliersStats>(response);
}

export async function listSupplierCountries(): Promise<string[]> {
  const response = await fetch(apiUrl("/api/suppliers/countries"), {
    cache: "no-store",
    headers: requestHeaders(),
  });
  const data = await parseApiResponse<{ countries: string[] }>(response);
  return data.countries;
}

export async function getSupplier(id: number) {
  const response = await fetch(apiUrl(`/api/suppliers/${id}`), {
    cache: "no-store",
    headers: requestHeaders(),
  });
  return parseApiResponse<{ supplier: SupplierRecord }>(response);
}

export async function createSupplier(input: CreateSupplierInput) {
  const response = await fetch(apiUrl("/api/suppliers"), {
    method: "POST",
    headers: requestHeaders(true),
    body: JSON.stringify(input),
  });
  return parseApiResponse<{ supplier: SupplierRecord }>(response);
}

export async function updateSupplier(id: number, input: UpdateSupplierInput) {
  const response = await fetch(apiUrl(`/api/suppliers/${id}`), {
    method: "PUT",
    headers: requestHeaders(true),
    body: JSON.stringify(input),
  });
  return parseApiResponse<{ supplier: SupplierRecord }>(response);
}

export async function deleteSupplier(id: number) {
  const response = await fetch(apiUrl(`/api/suppliers/${id}`), {
    method: "DELETE",
    headers: requestHeaders(),
  });
  return parseApiResponse<{ ok: boolean }>(response);
}
