import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { authService } from "../services";
import { requireMaster } from "../middlewares/auth.middleware";
import { Tenant, User, Workflow, ApiKey } from "../models";

export async function adminRoutes(fastify: FastifyInstance) {
  // All routes require master admin
  fastify.addHook("preHandler", requireMaster);

  // List all tenants
  fastify.get(
    "/tenants",
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const tenants = await authService.listAllTenants();

        return reply.send({
          success: true,
          data: { tenants },
        });
      } catch (error) {
        return reply.status(500).send({
          statusCode: 500,
          error: "Internal Server Error",
          message: "Failed to retrieve tenants",
        });
      }
    }
  );

  // Get tenant details with stats
  fastify.get<{ Params: { tenantId: string } }>(
    "/tenants/:tenantId",
    {
      schema: {
        params: {
          type: "object",
          required: ["tenantId"],
          properties: {
            tenantId: { type: "string" },
          },
        },
      },
    },
    async (request: FastifyRequest<{ Params: { tenantId: string } }>, reply: FastifyReply) => {
      try {
        const { tenantId } = request.params;

        const tenant = await Tenant.findOne({ tenantId });

        if (!tenant) {
          return reply.status(404).send({
            statusCode: 404,
            error: "Not Found",
            message: "Tenant not found",
          });
        }

        const [userCount, workflowCount, apiKeyCount] = await Promise.all([
          User.countDocuments({ tenantId: tenant._id }),
          Workflow.countDocuments({ tenantId: tenant._id }),
          ApiKey.countDocuments({ tenantId: tenant._id }),
        ]);

        return reply.send({
          success: true,
          data: {
            tenant: {
              id: tenant._id.toString(),
              tenantId: tenant.tenantId,
              name: tenant.name,
              description: tenant.description,
              isActive: tenant.isActive,
              settings: tenant.settings,
              createdAt: tenant.createdAt,
              stats: {
                users: userCount,
                workflows: workflowCount,
                apiKeys: apiKeyCount,
              },
            },
          },
        });
      } catch (error) {
        return reply.status(500).send({
          statusCode: 500,
          error: "Internal Server Error",
          message: "Failed to retrieve tenant",
        });
      }
    }
  );

  // Create a new tenant
  fastify.post<{ Body: { name: string; description?: string } }>(
    "/tenants",
    {
      schema: {
        body: {
          type: "object",
          required: ["name"],
          properties: {
            name: { type: "string", minLength: 2 },
            description: { type: "string" },
          },
        },
      },
    },
    async (request: FastifyRequest<{ Body: { name: string; description?: string } }>, reply: FastifyReply) => {
      try {
        const { name, description } = request.body;

        const tenant = new Tenant({
          name,
          description,
        });

        await tenant.save();

        return reply.status(201).send({
          success: true,
          message: "Tenant created",
          data: {
            tenant: {
              id: tenant._id.toString(),
              tenantId: tenant.tenantId,
              name: tenant.name,
              description: tenant.description,
            },
          },
        });
      } catch (error) {
        return reply.status(400).send({
          statusCode: 400,
          error: "Bad Request",
          message: error instanceof Error ? error.message : "Failed to create tenant",
        });
      }
    }
  );

  // Activate/Deactivate a tenant
  fastify.patch<{ Params: { tenantId: string }; Body: { isActive: boolean } }>(
    "/tenants/:tenantId/status",
    {
      schema: {
        params: {
          type: "object",
          required: ["tenantId"],
          properties: {
            tenantId: { type: "string" },
          },
        },
        body: {
          type: "object",
          required: ["isActive"],
          properties: {
            isActive: { type: "boolean" },
          },
        },
      },
    },
    async (request: FastifyRequest<{ Params: { tenantId: string }; Body: { isActive: boolean } }>, reply: FastifyReply) => {
      try {
        const { tenantId } = request.params;
        const { isActive } = request.body;

        const tenant = await Tenant.findOneAndUpdate(
          { tenantId },
          { isActive },
          { new: true }
        );

        if (!tenant) {
          return reply.status(404).send({
            statusCode: 404,
            error: "Not Found",
            message: "Tenant not found",
          });
        }

        return reply.send({
          success: true,
          message: `Tenant ${isActive ? "activated" : "deactivated"}`,
          data: {
            tenant: {
              id: tenant._id.toString(),
              tenantId: tenant.tenantId,
              name: tenant.name,
              isActive: tenant.isActive,
            },
          },
        });
      } catch (error) {
        return reply.status(500).send({
          statusCode: 500,
          error: "Internal Server Error",
          message: "Failed to update tenant",
        });
      }
    }
  );

  // List users in a tenant
  fastify.get<{ Params: { tenantId: string } }>(
    "/tenants/:tenantId/users",
    {
      schema: {
        params: {
          type: "object",
          required: ["tenantId"],
          properties: {
            tenantId: { type: "string" },
          },
        },
      },
    },
    async (request: FastifyRequest<{ Params: { tenantId: string } }>, reply: FastifyReply) => {
      try {
        const { tenantId } = request.params;

        const tenant = await Tenant.findOne({ tenantId });

        if (!tenant) {
          return reply.status(404).send({
            statusCode: 404,
            error: "Not Found",
            message: "Tenant not found",
          });
        }

        const users = await User.find({ tenantId: tenant._id }).sort({ createdAt: -1 });

        return reply.send({
          success: true,
          data: {
            users: users.map((u) => ({
              id: u._id.toString(),
              email: u.email,
              name: u.name,
              role: u.role,
              isActive: u.isActive,
              createdAt: u.createdAt,
            })),
          },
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

  // Platform stats
  fastify.get(
    "/stats",
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const [tenantCount, userCount, workflowCount, apiKeyCount] = await Promise.all([
          Tenant.countDocuments(),
          User.countDocuments(),
          Workflow.countDocuments(),
          ApiKey.countDocuments(),
        ]);

        return reply.send({
          success: true,
          data: {
            stats: {
              tenants: tenantCount,
              users: userCount,
              workflows: workflowCount,
              apiKeys: apiKeyCount,
            },
          },
        });
      } catch (error) {
        return reply.status(500).send({
          statusCode: 500,
          error: "Internal Server Error",
          message: "Failed to retrieve stats",
        });
      }
    }
  );
}

