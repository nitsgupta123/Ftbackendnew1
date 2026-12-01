import type { FastifyReply, FastifyRequest } from "fastify";
import { findAdminUserById } from "../../src/lib/auth-repository";
import { getEffectivePermissionMatrix } from "../../src/lib/permission-repository";
import {
  hasModulePermission,
  type PermissionAction,
} from "../../src/lib/permission-types";
import type { AdminRole } from "../../src/lib/auth-types";

/** Roles that always have full access, regardless of the permission matrix. */
export const SUPER_ROLES = new Set(["super_admin", "owner"]);

const ACTOR_CACHE_TTL_MS = 15_000;

interface Actor {
  id: number;
  role: AdminRole;
  name: string;
}

const actorCache = new Map<number, { actor: Actor; expiresAt: number }>();

export function invalidateActorCache(userId?: number): void {
  if (typeof userId === "number") {
    actorCache.delete(userId);
    return;
  }
  actorCache.clear();
}

/**
 * Resolves the caller from the database so demotions, deactivations, and
 * deletions take effect immediately instead of when the JWT expires.
 */
export async function resolveActor(request: FastifyRequest): Promise<Actor | null> {
  const userId = Number(request.user?.sub);
  if (!Number.isInteger(userId) || userId <= 0) return null;

  const cached = actorCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) return cached.actor;

  const user = await findAdminUserById(userId);
  if (!user || !user.isActive || !user.emailVerified) {
    actorCache.delete(userId);
    return null;
  }

  const actor: Actor = { id: user.id, role: user.role, name: user.fullName };
  actorCache.set(userId, { actor, expiresAt: Date.now() + ACTOR_CACHE_TTL_MS });
  return actor;
}

export function methodToAction(method: string): PermissionAction {
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return "view";
  if (method === "DELETE") return "delete";
  return "edit";
}

export async function requireModulePermission(
  request: FastifyRequest,
  reply: FastifyReply,
  moduleKey: string,
  action: PermissionAction
): Promise<FastifyReply | undefined> {
  const actor = await resolveActor(request);
  if (!actor) {
    return reply.status(401).send({ error: "Unauthorized" });
  }

  if (SUPER_ROLES.has(actor.role)) return undefined;

  const matrix = await getEffectivePermissionMatrix(actor.id, actor.role);
  if (!hasModulePermission(matrix.permissions, moduleKey, action)) {
    return reply.status(403).send({
      error: "Forbidden",
      message: `You do not have ${action} access to ${moduleKey.replace(/_/g, " ")}`,
    });
  }

  return undefined;
}

export async function requireSuperAdminRole(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<FastifyReply | undefined> {
  const actor = await resolveActor(request);
  if (!actor) {
    return reply.status(401).send({ error: "Unauthorized" });
  }
  if (!SUPER_ROLES.has(actor.role)) {
    return reply.status(403).send({
      error: "Forbidden",
      message: "Only Super Admin can perform this action",
    });
  }
  return undefined;
}

interface GuardOverride {
  pattern: RegExp;
  module: string;
  action?: PermissionAction;
}

/**
 * Route-scope guard: maps the HTTP method to view/edit/delete on `moduleKey`.
 * `overrides` lets a few routes in the same plugin use a different module.
 */
export function guardModule(moduleKey: string, overrides: GuardOverride[] = []) {
  return async function moduleGuard(request: FastifyRequest, reply: FastifyReply) {
    const path = (request.raw.url ?? "").split("?")[0];
    const override = overrides.find((row) => row.pattern.test(path));
    const key = override?.module ?? moduleKey;
    const action = override?.action ?? methodToAction(request.method);
    // requireModulePermission sends the 401/403 response itself.
    await requireModulePermission(request, reply, key, action);
  };
}
