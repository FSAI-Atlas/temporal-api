import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { userService } from "../services";
import { CreateApiKeySchema, CreateApiKeyInput } from "../types";
import { requireAuth, requireTenantId } from "../middlewares/auth.middleware";

export async function userRoutes(fastify: FastifyInstance) {
  // All routes require authentication
  fastify.addHook("preHandler", requireAuth);

  // Get tenant info
  fastify.get<{ Querystring: { tenant?: string } }>(
    "/tenant",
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

        const tenant = await userService.getTenantInfo(tenantId);

        return reply.send({
          success: true,
          data: { tenant },
        });
      } catch (error) {
        return reply.status(500).send({
          statusCode: 500,
          error: "Internal Server Error",
          message: "Failed to retrieve tenant info",
        });
      }
    }
  );

  // Get users in tenant
  fastify.get<{ Querystring: { tenant?: string } }>(
    "/tenant/users",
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

        const users = await userService.getTenantUsers(tenantId);

        return reply.send({
          success: true,
          data: { users },
        });
      } catch (error) {
        return reply.status(500).send({
          statusCode: 500,
          error: "Internal Server Error",
          message: "Failed to retrieve users",
        });
      }
    }
  );

  // Get all API keys for tenant
  fastify.get<{ Querystring: { tenant?: string } }>(
    "/api-keys",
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

        const apiKeys = await userService.getTenantApiKeys(tenantId);

        return reply.send({
          success: true,
          data: { apiKeys },
        });
      } catch (error) {
        return reply.status(500).send({
          statusCode: 500,
          error: "Internal Server Error",
          message: "Failed to retrieve API keys",
        });
      }
    }
  );

  // Get specific API key with secret (careful - shows secret)
  fastify.get<{ Params: { id: string }; Querystring: { tenant?: string } }>(
    "/api-keys/:id/secret",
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

        const { userId } = request.user;
        const { id } = request.params;
        const apiKey = await userService.getApiKeyWithSecret(tenantId, userId, id);

        return reply.send({
          success: true,
          data: { apiKey },
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to retrieve API key";

        return reply.status(404).send({
          statusCode: 404,
          error: "Not Found",
          message,
        });
      }
    }
  );

  // Create a new API key
  fastify.post<{ Body: CreateApiKeyInput; Querystring: { tenant?: string } }>(
    "/api-keys",
    {
      schema: {
        body: {
          type: "object",
          required: ["name"],
          properties: {
            name: { type: "string", minLength: 1, maxLength: 100 },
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
    async (request: FastifyRequest<{ Body: CreateApiKeyInput; Querystring: { tenant?: string } }>, reply: FastifyReply) => {
      try {
        const tenantId = requireTenantId(request, reply);
        if (!tenantId) return;

        const { userId } = request.user;
        const validated = CreateApiKeySchema.parse(request.body);
        const apiKey = await userService.createApiKey(tenantId, userId, validated);

        return reply.status(201).send({
          success: true,
          message: "API key created. Save the secret key, it will not be shown again.",
          data: { apiKey },
        });
      } catch (error) {
        return reply.status(400).send({
          statusCode: 400,
          error: "Bad Request",
          message: error instanceof Error ? error.message : "Failed to create API key",
        });
      }
    }
  );

  // Deactivate an API key
  fastify.patch<{ Params: { id: string }; Querystring: { tenant?: string } }>(
    "/api-keys/:id/deactivate",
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
        const apiKey = await userService.deactivateApiKey(tenantId, id);

        return reply.send({
          success: true,
          message: "API key deactivated",
          data: { apiKey },
        });
      } catch (error) {
        return reply.status(404).send({
          statusCode: 404,
          error: "Not Found",
          message: error instanceof Error ? error.message : "API key not found",
        });
      }
    }
  );

  // Reactivate an API key
  fastify.patch<{ Params: { id: string }; Querystring: { tenant?: string } }>(
    "/api-keys/:id/reactivate",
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
        const apiKey = await userService.reactivateApiKey(tenantId, id);

        return reply.send({
          success: true,
          message: "API key reactivated",
          data: { apiKey },
        });
      } catch (error) {
        return reply.status(404).send({
          statusCode: 404,
          error: "Not Found",
          message: error instanceof Error ? error.message : "API key not found",
        });
      }
    }
  );

  // Regenerate API key secret
  fastify.post<{ Params: { id: string }; Querystring: { tenant?: string } }>(
    "/api-keys/:id/regenerate-secret",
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
        const apiKey = await userService.regenerateApiKeySecret(tenantId, id);

        return reply.send({
          success: true,
          message: "Secret regenerated. Save the new secret, it will not be shown again.",
          data: { apiKey },
        });
      } catch (error) {
        return reply.status(404).send({
          statusCode: 404,
          error: "Not Found",
          message: error instanceof Error ? error.message : "API key not found",
        });
      }
    }
  );

  // Delete an API key
  fastify.delete<{ Params: { id: string }; Querystring: { tenant?: string } }>(
    "/api-keys/:id",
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
        await userService.deleteApiKey(tenantId, id);

        return reply.send({
          success: true,
          message: "API key deleted",
        });
      } catch (error) {
        return reply.status(404).send({
          statusCode: 404,
          error: "Not Found",
          message: error instanceof Error ? error.message : "API key not found",
        });
      }
    }
  );
}
