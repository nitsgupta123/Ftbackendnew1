import type { FastifyPluginAsync } from "fastify";
import { getEffectivePermissionMatrix } from "../../src/lib/permission-repository";
import { hasModulePermission } from "../../src/lib/permission-types";
import type { ContentDialect } from "../../src/lib/content-quality-types";
import { resolveActor, SUPER_ROLES } from "../lib/access";
import { checkContent } from "../lib/content-quality";
import { publicErrorMessage } from "../lib/errors";

/** Editors of either module may run the content checker. */
const CONTENT_MODULES = ["pages", "blogs"];

/** Dialects Harper's dictionaries support. */
const CONTENT_DIALECTS = new Set<string>([
  "american",
  "british",
  "australian",
  "canadian",
  "indian",
]);

export const registerContentQualityRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("onRequest", app.authenticate);

  app.post("/check", { bodyLimit: 2_000_000 }, async (request, reply) => {
    const actor = await resolveActor(request);
    if (!actor) {
      return reply.status(401).send({ error: "Unauthorized" });
    }

    if (!SUPER_ROLES.has(actor.role)) {
      const matrix = await getEffectivePermissionMatrix(actor.id, actor.role);
      const allowed = CONTENT_MODULES.some((moduleKey) =>
        hasModulePermission(matrix.permissions, moduleKey, "edit")
      );
      if (!allowed) {
        return reply.status(403).send({
          error: "Forbidden",
          message: "You do not have edit access to pages or blogs",
        });
      }
    }

    const body = (request.body ?? {}) as {
      html?: unknown;
      text?: unknown;
      mode?: unknown;
      dialect?: unknown;
    };
    const html = typeof body.html === "string" ? body.html : undefined;
    const text = typeof body.text === "string" ? body.text : undefined;

    if (!html && !text) {
      return reply
        .status(400)
        .send({ error: "A html or text body is required" });
    }

    const mode = body.mode === "thorough" ? "thorough" : "standard";
    const dialect =
      typeof body.dialect === "string" && CONTENT_DIALECTS.has(body.dialect)
        ? (body.dialect as ContentDialect)
        : "american";

    try {
      const result = await checkContent({ html, text, mode, dialect });
      return reply.send(result);
    } catch (error) {
      app.log.error(error);
      return reply.status(500).send({
        error: publicErrorMessage(error, "Failed to check content"),
      });
    }
  });
};
