import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { workflowService } from "../services";
import {
  PaginationSchema,
  WorkflowFiltersSchema,
  PaginationInput,
  WorkflowFiltersInput,
  RegisterWorkflowDeploymentSchema,
  RegisterWorkflowDeploymentInput,
} from "../types";
import { requireAuth, getEffectiveTenantId, requireTenantId } from "../middlewares/auth.middleware";
import { createLogger } from "../lib/logger";

const logger = createLogger("workflow-routes");

export async function workflowRoutes(fastify: FastifyInstance) {
  // All routes require authentication
  fastify.addHook("preHandler", requireAuth);

  // Register a workflow deployment (called by CLI after uploading to MinIO)
  fastify.post<{ Body: RegisterWorkflowDeploymentInput }>(
    "/register",
    {
      schema: {
        body: {
          type: "object",
          required: ["name", "taskQueue", "version", "trigger", "checksum", "minioPath"],
          properties: {
            name: { type: "string" },
            namespace: { type: "string", default: "default" },
            taskQueue: { type: "string" },
            version: { type: "string" },
            trigger: {
              type: "object",
              properties: {
                type: { type: "string", enum: ["schedule", "polling", "webhook", "manual"] },
                config: { type: "object" },
              },
            },
            checksum: { type: "string" },
            minioPath: { type: "string" },
          },
        },
      },
    },
    async (request: FastifyRequest<{ Body: RegisterWorkflowDeploymentInput }>, reply: FastifyReply) => {
      try {
        const { userId, isMaster } = request.user;
        const tenantId = requireTenantId(request, reply);
        if (!tenantId) return;

        const validated = RegisterWorkflowDeploymentSchema.parse(request.body);

        logger.info({ tenantId, userId, workflow: validated.name, version: validated.version, isMaster }, "Registering workflow deployment");

        const workflow = await workflowService.registerWorkflowDeployment(tenantId, userId, validated);

        logger.info({ workflowId: workflow.id, tenantId }, "Workflow deployment registered successfully");

        return reply.status(201).send({
          success: true,
          message: "Workflow deployment registered",
          data: { workflow },
        });
      } catch (error) {
        logger.error(error, "Failed to register workflow deployment");
        return reply.status(400).send({
          statusCode: 400,
          error: "Bad Request",
          message: error instanceof Error ? error.message : "Failed to register deployment",
        });
      }
    }
  );

  // Get all workflows for tenant
  fastify.get<{ Querystring: PaginationInput & WorkflowFiltersInput & { tenant?: string } }>(
    "/",
    {
      schema: {
        querystring: {
          type: "object",
          properties: {
            page: { type: "number", default: 1 },
            limit: { type: "number", default: 20, maximum: 100 },
            namespace: { type: "string" },
            name: { type: "string" },
            isActive: { type: "boolean" },
            tenant: { type: "string" }, // For master admin
          },
        },
      },
    },
    async (request: FastifyRequest<{ Querystring: PaginationInput & WorkflowFiltersInput & { tenant?: string } }>, reply: FastifyReply) => {
      try {
        const tenantId = requireTenantId(request, reply);
        if (!tenantId) return;

        const pagination = PaginationSchema.parse(request.query);
        const filters = WorkflowFiltersSchema.parse(request.query);

        const result = await workflowService.getTenantWorkflows(tenantId, pagination, filters);

        return reply.send({
          success: true,
          data: result,
        });
      } catch (error) {
        return reply.status(500).send({
          statusCode: 500,
          error: "Internal Server Error",
          message: "Failed to retrieve workflows",
        });
      }
    }
  );

  // Get workflow by ID
  fastify.get<{ Params: { id: string }; Querystring: { tenant?: string } }>(
    "/:id",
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

        const workflow = await workflowService.getWorkflowById(tenantId, id);

        return reply.send({
          success: true,
          data: { workflow },
        });
      } catch (error) {
        return reply.status(404).send({
          statusCode: 404,
          error: "Not Found",
          message: error instanceof Error ? error.message : "Workflow not found",
        });
      }
    }
  );

  // Get workflow by name (latest version)
  fastify.get<{ Params: { name: string }; Querystring: { tenant?: string } }>(
    "/name/:name",
    {
      schema: {
        params: {
          type: "object",
          required: ["name"],
          properties: {
            name: { type: "string" },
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
    async (request: FastifyRequest<{ Params: { name: string }; Querystring: { tenant?: string } }>, reply: FastifyReply) => {
      try {
        const tenantId = requireTenantId(request, reply);
        if (!tenantId) return;

        const { name } = request.params;

        const workflow = await workflowService.getWorkflowByName(tenantId, name);

        return reply.send({
          success: true,
          data: { workflow },
        });
      } catch (error) {
        return reply.status(404).send({
          statusCode: 404,
          error: "Not Found",
          message: error instanceof Error ? error.message : "Workflow not found",
        });
      }
    }
  );

  // Get all versions of a workflow
  fastify.get<{ Params: { name: string }; Querystring: { tenant?: string } }>(
    "/name/:name/versions",
    {
      schema: {
        params: {
          type: "object",
          required: ["name"],
          properties: {
            name: { type: "string" },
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
    async (request: FastifyRequest<{ Params: { name: string }; Querystring: { tenant?: string } }>, reply: FastifyReply) => {
      try {
        const tenantId = requireTenantId(request, reply);
        if (!tenantId) return;

        const { name } = request.params;

        const versions = await workflowService.getWorkflowVersions(tenantId, name);

        return reply.send({
          success: true,
          data: { versions },
        });
      } catch (error) {
        return reply.status(500).send({
          statusCode: 500,
          error: "Internal Server Error",
          message: "Failed to retrieve workflow versions",
        });
      }
    }
  );

  // Get tenant's namespaces
  fastify.get<{ Querystring: { tenant?: string } }>(
    "/namespaces",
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

        const namespaces = await workflowService.getTenantNamespaces(tenantId);

        return reply.send({
          success: true,
          data: { namespaces },
        });
      } catch (error) {
        return reply.status(500).send({
          statusCode: 500,
          error: "Internal Server Error",
          message: "Failed to retrieve namespaces",
        });
      }
    }
  );

  // Deactivate a workflow
  fastify.patch<{ Params: { id: string }; Querystring: { tenant?: string } }>(
    "/:id/deactivate",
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

        const workflow = await workflowService.deactivateWorkflow(tenantId, id);

        return reply.send({
          success: true,
          message: "Workflow deactivated",
          data: { workflow },
        });
      } catch (error) {
        return reply.status(404).send({
          statusCode: 404,
          error: "Not Found",
          message: error instanceof Error ? error.message : "Workflow not found",
        });
      }
    }
  );
}
