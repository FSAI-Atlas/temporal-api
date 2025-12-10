import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { authService } from "../services";
import { CliLoginSchema, CliLoginInput } from "../types";
import { Tenant } from "../models";

export async function cliRoutes(fastify: FastifyInstance) {
  // CLI login using API key and secret
  fastify.post<{ Body: CliLoginInput }>(
    "/login",
    {
      schema: {
        body: {
          type: "object",
          required: ["apiKey", "secretKey"],
          properties: {
            apiKey: { type: "string" },
            secretKey: { type: "string" },
          },
        },
      },
    },
    async (request: FastifyRequest<{ Body: CliLoginInput }>, reply: FastifyReply) => {
      try {
        const validated = CliLoginSchema.parse(request.body);
        const result = await authService.loginCli(validated, fastify);

        return reply.send({
          success: true,
          message: "CLI authentication successful",
          data: result,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Authentication failed";

        return reply.status(401).send({
          statusCode: 401,
          error: "Unauthorized",
          message,
        });
      }
    }
  );

  // Verify CLI token is valid
  fastify.get(
    "/verify",
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        await request.jwtVerify();

        const { userId, tenantId, email, role, type, isMaster } = request.user;

        if (type !== "cli") {
          return reply.status(403).send({
            statusCode: 403,
            error: "Forbidden",
            message: "This endpoint requires CLI authentication",
          });
        }

        // Verify user is still active
        const isValid = await authService.verifyUserToken(userId);

        if (!isValid) {
          return reply.status(401).send({
            statusCode: 401,
            error: "Unauthorized",
            message: "User account is disabled",
          });
        }

        // Get tenant info (may be null for master admin)
        let tenant = null;
        if (tenantId) {
          const tenantDoc = await Tenant.findById(tenantId);
          if (tenantDoc) {
            tenant = {
              id: tenantDoc._id.toString(),
              tenantId: tenantDoc.tenantId,
              name: tenantDoc.name,
            };
          }
        }

        return reply.send({
          success: true,
          data: {
            userId,
            tenantId,
            email,
            role,
            type,
            isMaster,
            tenant,
            valid: true,
          },
        });
      } catch (error) {
        return reply.status(401).send({
          statusCode: 401,
          error: "Unauthorized",
          message: "Invalid or expired token",
        });
      }
    }
  );
}
