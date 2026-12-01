import type { FastifyReply } from "fastify";
import { isDbConnectionError } from "../../src/lib/db";

const LEAK_PATTERNS = [
  /\bER_[A-Z_]+\b/,
  /\bSQL\b/i,
  /mysql/i,
  /node_modules/i,
  /[A-Za-z]:\\/,
  /\/(home|var|usr|srv)\//,
  /ECONNREFUSED|ETIMEDOUT|EHOSTUNREACH|ENOTFOUND/,
  /\bat .+:\d+:\d+/,
];

/**
 * Returns a message that is safe to expose to API clients.
 * Raw driver/database errors never reach the browser in production.
 */
export function publicErrorMessage(error: unknown, fallback: string): string {
  if (isDbConnectionError(error)) {
    return "Database is unavailable. Please try again.";
  }

  const message = error instanceof Error ? error.message.trim() : "";
  if (!message) return fallback;

  if (process.env.NODE_ENV !== "production") return message;
  if (process.env.API_EXPOSE_ERRORS === "true") return message;
  if (LEAK_PATTERNS.some((pattern) => pattern.test(message))) return fallback;

  // Production defaults to the safe fallback; only explicitly whitelisted
  // messages (sent via reply.send in the route) reach clients.
  return fallback;
}

export function sendRouteError(reply: FastifyReply, error: unknown, fallback: string) {
  if (isDbConnectionError(error)) {
    return reply.status(503).send({
      error: "Database is unavailable. Start MySQL and try again.",
    });
  }

  return reply.status(500).send({
    error: publicErrorMessage(error, fallback),
  });
}
