import fs from "node:fs/promises";
import { publicErrorMessage } from "../lib/errors";
import path from "node:path";
import type { FastifyPluginAsync, FastifyReply } from "fastify";

const MIME_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
};

function getLegacyAssetBaseUrl() {
  const base = process.env.LEGACY_ASSET_BASE_URL ?? "https://fayyaztravels.com/";
  return base.endsWith("/") ? base : `${base}/`;
}

function getAllowedRemoteHosts(): Set<string> {
  const configured = (process.env.LEGACY_ASSET_ALLOWED_HOSTS ?? "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);

  if (configured.length) return new Set(configured);

  const hosts = new Set<string>(["fayyaztravels.com", "www.fayyaztravels.com"]);
  try {
    hosts.add(new URL(getLegacyAssetBaseUrl()).hostname.toLowerCase());
  } catch {
    // ignore malformed base URL
  }
  return hosts;
}

const PRIVATE_HOST_PATTERN =
  /^(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|169\.254\.|::1|\[::1\]|.*\.local|.*\.internal)$/i;

function isPrivateHost(hostname: string): boolean {
  if (PRIVATE_HOST_PATTERN.test(hostname)) return true;
  // 172.16.0.0 – 172.31.255.255
  const match = /^172\.(\d{1,3})\./.exec(hostname);
  if (match) {
    const second = Number(match[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

/** Only allow http(s) requests to explicitly allow-listed, public hosts. */
function assertAllowedRemoteUrl(sourceUrl: string): URL {
  const url = new URL(sourceUrl);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Unsupported asset protocol");
  }
  const hostname = url.hostname.toLowerCase();
  if (isPrivateHost(hostname)) {
    throw new Error("Asset host is not allowed");
  }
  if (!getAllowedRemoteHosts().has(hostname)) {
    throw new Error("Asset host is not allowed");
  }
  return url;
}

function getLegacyAssetRootPath() {
  return process.env.LEGACY_ASSET_ROOT_PATH?.trim() || null;
}

function normalizeAssetPath(assetPath: string) {
  return decodeURIComponent(assetPath).replace(/^\/+/, "");
}

function buildRemoteAssetUrl(assetPath: string) {
  const normalized = normalizeAssetPath(assetPath);
  const segments = normalized.split("/").map((segment) => encodeURIComponent(segment));
  return new URL(segments.join("/"), getLegacyAssetBaseUrl()).toString();
}

async function readLocalAsset(assetPath: string) {
  const root = getLegacyAssetRootPath();
  if (!root) return null;

  if (assetPath.includes("\0")) return null;

  const normalized = normalizeAssetPath(assetPath);
  const rootResolved = path.resolve(root);
  const absolutePath = path.resolve(rootResolved, normalized);

  // Block traversal outside the configured root (including sibling-prefix dirs).
  if (absolutePath !== rootResolved && !absolutePath.startsWith(rootResolved + path.sep)) {
    return null;
  }

  const ext = path.extname(absolutePath).toLowerCase();
  const contentType = MIME_TYPES[ext];
  if (!contentType) return null;

  try {
    const buffer = await fs.readFile(absolutePath);
    return {
      buffer,
      contentType,
    };
  } catch {
    return null;
  }
}

const MAX_REMOTE_ASSET_BYTES = 20 * 1024 * 1024;

async function fetchRemoteAsset(sourceUrl: string) {
  let url: URL;
  try {
    url = assertAllowedRemoteUrl(sourceUrl);
  } catch {
    return null;
  }

  const response = await fetch(url, {
    headers: {
      Accept: "image/*",
      "User-Agent": "ftadmin/1.0",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    return null;
  }

  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.startsWith("image/")) {
    return null;
  }

  const declaredSize = Number(response.headers.get("content-length") ?? "0");
  if (declaredSize > MAX_REMOTE_ASSET_BYTES) {
    return null;
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.byteLength > MAX_REMOTE_ASSET_BYTES) {
    return null;
  }

  return { buffer, contentType };
}

type AssetPayload = { buffer: Buffer; contentType: string };
function sendAsset(reply: FastifyReply, asset: AssetPayload) {
  return reply
    .header("Content-Type", asset.contentType)
    .header("Cache-Control", "public, max-age=3600")
    .header("Content-Security-Policy", "default-src 'none'; sandbox")
    .header("X-Content-Type-Options", "nosniff")
    .send(asset.buffer);
}
export const registerLegacyAssetRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("onRequest", app.authenticate);

  app.get("/remote", async (request, reply) => {
    try {
      const { url } = request.query as { url?: string };
      if (!url) {
        return reply.status(400).send({ error: "Image url is required" });
      }

      const remote = await fetchRemoteAsset(url);
      if (!remote) {
        return reply.status(404).send({ error: "Asset not found" });
      }

      return sendAsset(reply, remote);
    } catch (error) {
      app.log.error(error);
      return reply.status(500).send({
        error: publicErrorMessage(error, "Failed to fetch legacy asset"),
      });
    }
  });

  app.get("/*", async (request, reply) => {
    try {
      const assetPath = (request.params as { "*": string })["*"];
      if (!assetPath) {
        return reply.status(400).send({ error: "Asset path is required" });
      }

      const local = await readLocalAsset(assetPath);
      if (local) {
        return sendAsset(reply, local);
      }

      const sourceUrl = buildRemoteAssetUrl(assetPath);
      const remote = await fetchRemoteAsset(sourceUrl);
      if (!remote) {
        return reply.status(404).send({ error: "Asset not found" });
      }

      return sendAsset(reply, remote);
    } catch (error) {
      app.log.error(error);
      return reply.status(500).send({
        error: publicErrorMessage(error, "Failed to fetch legacy asset"),
      });
    }
  });
};
