import { AUDIT_USER_HEADER } from "./audit-context";
import { getStoredToken, getStoredUser } from "./auth-storage";
import type {
  ContentDialect,
  ContentQualityMode,
  ContentQualityResult,
} from "./content-quality-types";
import { parseApiResponse } from "./parse-api-response";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

function requestHeaders(): HeadersInit {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const user = getStoredUser();
  if (user?.fullName) {
    headers[AUDIT_USER_HEADER] = user.fullName;
  }
  return headers;
}

/**
 * Sends page or blog content to the API, which runs an offline
 * spelling/grammar check (Harper WebAssembly) and returns the findings.
 */
export async function checkContentQuality(input: {
  html?: string;
  text?: string;
  mode?: ContentQualityMode;
  dialect?: ContentDialect;
}): Promise<ContentQualityResult> {
  const response = await fetch(`${API_BASE}/api/content-quality/check`, {
    method: "POST",
    headers: requestHeaders(),
    body: JSON.stringify(input),
    cache: "no-store",
  });

  return parseApiResponse<ContentQualityResult>(response);
}
