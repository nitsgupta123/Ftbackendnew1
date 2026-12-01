import type { FastifyReply, FastifyRequest } from "fastify";
import { requireSuperAdminRole } from "./access";

/**
 * Audit identity comes from the verified JWT only. The old
 * `x-audit-user` header fallback let any caller forge the audit trail.
 */
export function getRequestAudit(request: FastifyRequest) {
  const name = request.user?.name?.trim();
  if (name) return { user: name };
  const email = request.user?.email?.trim();
  if (email) return { user: email };
  return { user: "system" };
}

/** Super Admin check against the live database role (never a stale JWT role). */
export async function requireSuperAdmin(
  request: FastifyRequest,
  reply: FastifyReply
) {
  return requireSuperAdminRole(request, reply);
}
