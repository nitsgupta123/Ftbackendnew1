import "./env";
import path from "node:path";
import { mkdirSync } from "node:fs";
import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import { registerAuthPlugin } from "./plugins/auth";
import { registerAuthRoutes } from "./routes/auth";
import { registerPackageRoutes } from "./routes/packages";
import { registerLegacyAssetRoutes } from "./routes/legacy-assets";
import { registerCategoryRoutes } from "./routes/categories";
import { registerPackageCatalogRoutes } from "./routes/package-catalog";
import { registerUserRoutes } from "./routes/users";
import { registerPricingRulesRoutes } from "./routes/pricing-rules";
import { registerPackageTemplateRoutes } from "./routes/package-templates";
import { registerBlogRoutes } from "./routes/blogs";
import { registerBlogCategoryRoutes } from "./routes/blog-categories";
import { registerPageRoutes } from "./routes/pages";
import { registerContentQualityRoutes } from "./routes/content-quality";
import { warmContentQuality } from "./lib/content-quality";
import { registerDashboardRoutes } from "./routes/dashboard";
import { registerEnquiryRoutes } from "./routes/enquiries";
import { registerSettingsRoutes } from "./routes/settings";
import { registerMediaRoutes } from "./routes/media";
import { registerPermissionRoutes } from "./routes/permissions";
import { registerSupplierRoutes } from "./routes/suppliers";
import { registerPromotionRoutes } from "./routes/promotions";
import { roomTypeRoutes } from "./routes/room-types";
import { isDbConnectionError, verifyDbConnection } from "../src/lib/db";
import { publicErrorMessage } from "./lib/errors";
import { startBlogPublishScheduler } from "./jobs/blog-publish-scheduler";

const PORT = Number(process.env.API_PORT ?? 4000);
const HOST = process.env.API_HOST ?? "0.0.0.0";
const UPLOAD_ROOT = path.join(process.cwd(), "uploads");

async function buildServer() {
  mkdirSync(UPLOAD_ROOT, { recursive: true });

  const app = Fastify({
    logger: {
      level: process.env.API_LOG_LEVEL ?? "info",
    },
    bodyLimit: Number(process.env.API_BODY_LIMIT ?? 15 * 1024 * 1024),
    trustProxy: process.env.API_TRUST_PROXY === "true",
  });

  // Baseline hardening headers for every API and upload response.
  app.addHook("onSend", async (_request, reply, payload) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("X-Frame-Options", "DENY");
    reply.header("Referrer-Policy", "no-referrer");
    reply.header("Cross-Origin-Resource-Policy", "same-site");
    reply.header("X-Permitted-Cross-Domain-Policies", "none");
    return payload;
  });

  await app.register(cors, {
    origin: process.env.CORS_ORIGIN?.split(",").map((origin) => origin.trim()).filter(Boolean) ?? [
      "http://localhost:3000",
      "http://127.0.0.1:3000",
    ],
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    credentials: false,
    maxAge: 600,
  });

  await app.register(multipart, {
    limits: {
      fileSize: 80 * 1024 * 1024,
      files: 1,
    },
  });

  await app.register(fastifyStatic, {
    root: UPLOAD_ROOT,
    prefix: "/uploads/",
    decorateReply: false,
    dotfiles: "deny",
    index: false,
    setHeaders: (res) => {
      res.header("X-Content-Type-Options", "nosniff");
      res.header("Content-Security-Policy", "default-src 'none'; sandbox");
    },
  });

  app.get("/health", async () => ({
    ok: true,
    service: "ftbackend",
  }));

  await registerAuthPlugin(app);
  await app.register(registerAuthRoutes, { prefix: "/api/auth" });
  await app.register(registerPackageRoutes, { prefix: "/api/packages" });
  await app.register(registerCategoryRoutes, { prefix: "/api/categories" });
  await app.register(registerPackageCatalogRoutes("type"), { prefix: "/api/package-types" });
  await app.register(registerPackageCatalogRoutes("theme"), { prefix: "/api/package-themes" });
  await app.register(registerUserRoutes, { prefix: "/api/users" });
  await app.register(registerPricingRulesRoutes, { prefix: "/api/pricing-rules" });
  await app.register(registerPackageTemplateRoutes, { prefix: "/api/package-templates" });
  await app.register(registerBlogRoutes, { prefix: "/api/blogs" });
  await app.register(registerBlogCategoryRoutes, { prefix: "/api/blog-categories" });
  await app.register(registerPageRoutes, { prefix: "/api/pages" });
  await app.register(registerContentQualityRoutes, {
    prefix: "/api/content-quality",
  });
  await app.register(registerDashboardRoutes, { prefix: "/api/dashboard" });
  await app.register(registerEnquiryRoutes, { prefix: "/api/enquiries" });
  await app.register(registerSettingsRoutes, { prefix: "/api/settings" });
  await app.register(registerMediaRoutes, { prefix: "/api/media" });
  await app.register(registerPermissionRoutes, { prefix: "/api/permissions" });
  await app.register(registerSupplierRoutes, { prefix: "/api/suppliers" });
  await app.register(registerPromotionRoutes, { prefix: "/api/promotions" });
  await app.register(roomTypeRoutes, { prefix: "/api/room-types" });
  await app.register(registerLegacyAssetRoutes, { prefix: "/api/legacy-assets" });

  app.setErrorHandler((error, _request, reply) => {
    if (isDbConnectionError(error)) {
      return reply.status(503).send({
        error: "Database is unavailable. Start MySQL and try again.",
      });
    }

    app.log.error(error);
    const statusCode =
      typeof (error as { statusCode?: number }).statusCode === "number" &&
      (error as { statusCode: number }).statusCode < 500
        ? (error as { statusCode: number }).statusCode
        : 500;

    if (statusCode < 500) {
      return reply.status(statusCode).send({
        error: publicErrorMessage(error, "Request could not be processed"),
      });
    }

    return reply.status(500).send({
      error: publicErrorMessage(error, "Internal server error"),
    });
  });

  return app;
}

async function start() {
  const app = await buildServer();

  try {
    await verifyDbConnection();
    app.log.info("Database connection verified");
  } catch (error) {
    app.log.error(
      error,
      "Database connection failed. Start MySQL (e.g. XAMPP) and restart the API server."
    );
    process.exit(1);
  }

  try {
    await app.listen({ port: PORT, host: HOST });
    app.log.info(`Fastify API running at http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}`);
    startBlogPublishScheduler(app.log);
    warmContentQuality();
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
}

start();
