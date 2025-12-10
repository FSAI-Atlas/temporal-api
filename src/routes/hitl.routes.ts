import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { hitlService } from "../services";
import {
  CreateHitlTaskSchema,
  HitlDecisionSchema,
  PaginationSchema,
  CreateHitlTaskInput,
  HitlDecisionInput,
  PaginationInput,
} from "../types";
import { HitlTaskStatus } from "../models";
import { requireAuth, requireTenantId } from "../middlewares/auth.middleware";

export async function hitlRoutes(fastify: FastifyInstance) {
  // All routes require authentication
  fastify.addHook("preHandler", requireAuth);

  // Create a new HITL task (typically called by a workflow)
  fastify.post<{ Body: CreateHitlTaskInput; Querystring: { tenant?: string } }>(
    "/tasks",
    {
      schema: {
        body: {
          type: "object",
          required: ["workflowId", "workflowRunId", "taskToken", "title"],
          properties: {
            workflowId: { type: "string" },
            workflowRunId: { type: "string" },
            taskToken: { type: "string" },
            title: { type: "string" },
            description: { type: "string" },
            data: { type: "object" },
            expiresInMinutes: { type: "number", default: 60 },
          },
        },
        querystring: {
          type: "object",
          properties: {
            tenant: { type: "string" },
          },
        },
      },
    },
    async (request: FastifyRequest<{ Body: CreateHitlTaskInput; Querystring: { tenant?: string } }>, reply: FastifyReply) => {
      try {
        const tenantId = requireTenantId(request, reply);
        if (!tenantId) return;

        const validated = CreateHitlTaskSchema.parse(request.body);
        const task = await hitlService.createHitlTask(tenantId, validated);

        return reply.status(201).send({
          success: true,
          message: "HITL task created",
          data: { task },
        });
      } catch (error) {
        return reply.status(400).send({
          statusCode: 400,
          error: "Bad Request",
          message: error instanceof Error ? error.message : "Failed to create task",
        });
      }
    }
  );

  // Get pending tasks
  fastify.get<{ Querystring: PaginationInput & { tenant?: string } }>(
    "/tasks/pending",
    {
      schema: {
        querystring: {
          type: "object",
          properties: {
            page: { type: "number", default: 1 },
            limit: { type: "number", default: 20, maximum: 100 },
            tenant: { type: "string" },
          },
        },
      },
    },
    async (request: FastifyRequest<{ Querystring: PaginationInput & { tenant?: string } }>, reply: FastifyReply) => {
      try {
        const tenantId = requireTenantId(request, reply);
        if (!tenantId) return;

        const pagination = PaginationSchema.parse(request.query);
        const result = await hitlService.getPendingTasks(tenantId, pagination);

        return reply.send({
          success: true,
          data: result,
        });
      } catch (error) {
        return reply.status(500).send({
          statusCode: 500,
          error: "Internal Server Error",
          message: "Failed to retrieve pending tasks",
        });
      }
    }
  );

  // Get all tasks with optional status filter
  fastify.get<{ Querystring: PaginationInput & { status?: HitlTaskStatus; tenant?: string } }>(
    "/tasks",
    {
      schema: {
        querystring: {
          type: "object",
          properties: {
            page: { type: "number", default: 1 },
            limit: { type: "number", default: 20, maximum: 100 },
            status: { type: "string", enum: ["pending", "approved", "rejected", "expired"] },
            tenant: { type: "string" },
          },
        },
      },
    },
    async (
      request: FastifyRequest<{ Querystring: PaginationInput & { status?: HitlTaskStatus; tenant?: string } }>,
      reply: FastifyReply
    ) => {
      try {
        const tenantId = requireTenantId(request, reply);
        if (!tenantId) return;

        const pagination = PaginationSchema.parse(request.query);
        const { status } = request.query;

        const result = await hitlService.getTenantTasks(tenantId, pagination, status);

        return reply.send({
          success: true,
          data: result,
        });
      } catch (error) {
        return reply.status(500).send({
          statusCode: 500,
          error: "Internal Server Error",
          message: "Failed to retrieve tasks",
        });
      }
    }
  );

  // Get task statistics
  fastify.get<{ Querystring: { tenant?: string } }>(
    "/tasks/stats",
    {
      schema: {
        querystring: {
          type: "object",
          properties: {
            tenant: { type: "string" },
          },
        },
      },
    },
    async (request: FastifyRequest<{ Querystring: { tenant?: string } }>, reply: FastifyReply) => {
      try {
        const tenantId = requireTenantId(request, reply);
        if (!tenantId) return;

        const stats = await hitlService.getTaskStats(tenantId);

        return reply.send({
          success: true,
          data: { stats },
        });
      } catch (error) {
        return reply.status(500).send({
          statusCode: 500,
          error: "Internal Server Error",
          message: "Failed to retrieve task statistics",
        });
      }
    }
  );

  // Get a specific task
  fastify.get<{ Params: { id: string }; Querystring: { tenant?: string } }>(
    "/tasks/:id",
    {
      schema: {
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        querystring: {
          type: "object",
          properties: {
            tenant: { type: "string" },
          },
        },
      },
    },
    async (request: FastifyRequest<{ Params: { id: string }; Querystring: { tenant?: string } }>, reply: FastifyReply) => {
      try {
        const tenantId = requireTenantId(request, reply);
        if (!tenantId) return;

        const { id } = request.params;

        const task = await hitlService.getTaskById(tenantId, id);

        return reply.send({
          success: true,
          data: { task },
        });
      } catch (error) {
        return reply.status(404).send({
          statusCode: 404,
          error: "Not Found",
          message: error instanceof Error ? error.message : "Task not found",
        });
      }
    }
  );

  // Make a decision on a task (approve/reject)
  fastify.post<{ Params: { id: string }; Body: HitlDecisionInput; Querystring: { tenant?: string } }>(
    "/tasks/:id/decision",
    {
      schema: {
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        body: {
          type: "object",
          required: ["action"],
          properties: {
            action: { type: "string", enum: ["approve", "reject"] },
            comment: { type: "string" },
          },
        },
        querystring: {
          type: "object",
          properties: {
            tenant: { type: "string" },
          },
        },
      },
    },
    async (
      request: FastifyRequest<{ Params: { id: string }; Body: HitlDecisionInput; Querystring: { tenant?: string } }>,
      reply: FastifyReply
    ) => {
      try {
        const tenantId = requireTenantId(request, reply);
        if (!tenantId) return;

        const { userId } = request.user;
        const { id } = request.params;
        const validated = HitlDecisionSchema.parse(request.body);

        const result = await hitlService.makeDecision(tenantId, userId, id, validated);

        return reply.send({
          success: true,
          message: `Task ${validated.action === "approve" ? "approved" : "rejected"}`,
          data: { task: result },
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to process decision";
        const statusCode = message.includes("not found") ? 404 : 400;

        return reply.status(statusCode).send({
          statusCode,
          error: statusCode === 404 ? "Not Found" : "Bad Request",
          message,
        });
      }
    }
  );
}
