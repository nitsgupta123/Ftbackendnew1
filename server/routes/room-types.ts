import type { FastifyPluginAsync } from "fastify";
import { publicErrorMessage } from "../lib/errors";
import { guardModule } from "../lib/access";
import { getRequestAudit, requireSuperAdmin } from "../lib/audit";
import {
  createRoomType,
  deleteRoomType,
  getRoomTypeById,
  listRoomTypes,
  updateRoomType,
} from "../../src/lib/room-type-repository";
import type { ListRoomTypesParams, RoomTypeStatus } from "../../src/lib/room-type-types";
import { createRoomTypeSchema, updateRoomTypeSchema } from "../../src/lib/validation";

const VALID_STATUSES: RoomTypeStatus[] = ["active", "inactive"];

function parseStatus(value?: string): RoomTypeStatus | "all" | undefined {
  if (!value) return undefined;
  if (value === "all") return "all";
  return VALID_STATUSES.includes(value as RoomTypeStatus)
    ? (value as RoomTypeStatus)
    : undefined;
}

export const roomTypeRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("onRequest", app.authenticate);
  // Room types are managed from Settings, so they follow the settings module grant.
  app.addHook("preHandler", guardModule("settings"));

  app.get("/", async (request, reply) => {
    try {
      const query = request.query as Record<string, string | undefined>;
      const params: ListRoomTypesParams = {
        search: query.search,
        status: parseStatus(query.status) ?? "all",
        activeOnly: query.activeOnly === "true" || query.activeOnly === "1",
      };
      return reply.send(await listRoomTypes(params));
    } catch (error) {
      app.log.error(error);
      return reply
        .status(500)
        .send({ error: publicErrorMessage(error, "Failed to list room types") });
    }
  });

  app.get("/:id", async (request, reply) => {
    try {
      const id = Number((request.params as { id: string }).id);
      if (!Number.isInteger(id) || id <= 0) {
        return reply.status(400).send({ error: "Invalid room type ID" });
      }
      const item = await getRoomTypeById(id);
      if (!item) return reply.status(404).send({ error: "Room type not found" });
      return reply.send({ item });
    } catch (error) {
      app.log.error(error);
      return reply
        .status(500)
        .send({ error: publicErrorMessage(error, "Failed to fetch room type") });
    }
  });

  app.post("/", async (request, reply) => {
    try {
      const parsed = createRoomTypeSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "Validation failed",
          details: parsed.error.flatten(),
        });
      }
      const item = await createRoomType(parsed.data, getRequestAudit(request));
      return reply.status(201).send({ item });
    } catch (error) {
      app.log.error(error);
      const message = publicErrorMessage(error, "Failed to create room type");
      return reply.status(message.includes("already exists") ? 409 : 500).send({ error: message });
    }
  });

  app.put("/:id", async (request, reply) => {
    try {
      const id = Number((request.params as { id: string }).id);
      if (!Number.isInteger(id) || id <= 0) {
        return reply.status(400).send({ error: "Invalid room type ID" });
      }
      const parsed = updateRoomTypeSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "Validation failed",
          details: parsed.error.flatten(),
        });
      }
      const item = await updateRoomType(id, parsed.data, getRequestAudit(request));
      if (!item) return reply.status(404).send({ error: "Room type not found" });
      return reply.send({ item });
    } catch (error) {
      app.log.error(error);
      const message = publicErrorMessage(error, "Failed to update room type");
      return reply.status(message.includes("already exists") ? 409 : 500).send({ error: message });
    }
  });

  app.delete("/:id", async (request, reply) => {
    const forbidden = await requireSuperAdmin(request, reply);
    if (forbidden) return forbidden;

    try {
      const id = Number((request.params as { id: string }).id);
      if (!Number.isInteger(id) || id <= 0) {
        return reply.status(400).send({ error: "Invalid room type ID" });
      }
      const deleted = await deleteRoomType(id);
      if (!deleted) return reply.status(404).send({ error: "Room type not found" });
      return reply.send({ ok: true });
    } catch (error) {
      app.log.error(error);
      return reply
        .status(500)
        .send({ error: publicErrorMessage(error, "Failed to delete room type") });
    }
  });
};
