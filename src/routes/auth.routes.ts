import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { authService } from "../services";
import { RegisterUserSchema, LoginUserSchema, RegisterUserInput, LoginUserInput } from "../types";
import { requireAuth } from "../middlewares/auth.middleware";

export async function authRoutes(fastify: FastifyInstance) {
  // Register a new user (creates a new tenant)
  fastify.post<{ Body: RegisterUserInput }>(
    "/register",
    {
      schema: {
        body: {
          type: "object",
          required: ["email", "password", "name"],
          properties: {
            email: { type: "string", format: "email" },
            password: { type: "string", minLength: 8 },
            name: { type: "string", minLength: 2 },
            tenantName: { type: "string", minLength: 2 },
          },
        },
      },
    },
    async (request: FastifyRequest<{ Body: RegisterUserInput }>, reply: FastifyReply) => {
      try {
        const validated = RegisterUserSchema.parse(request.body);
        const result = await authService.registerUser(validated);

        return reply.status(201).send({
          success: true,
          message: "User and workspace created successfully. Create an API key to use the CLI.",
          data: result,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Registration failed";

        if (message === "Email already registered") {
          return reply.status(409).send({
            statusCode: 409,
            error: "Conflict",
            message,
          });
        }

        return reply.status(400).send({
          statusCode: 400,
          error: "Bad Request",
          message,
        });
      }
    }
  );

  // Login user
  fastify.post<{ Body: LoginUserInput }>(
    "/login",
    {
      schema: {
        body: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: { type: "string", format: "email" },
            password: { type: "string" },
          },
        },
      },
    },
    async (request: FastifyRequest<{ Body: LoginUserInput }>, reply: FastifyReply) => {
      try {
        const validated = LoginUserSchema.parse(request.body);
        const result = await authService.loginUser(validated, fastify);

        return reply.send({
          success: true,
          message: "Login successful",
          data: result,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Login failed";

        return reply.status(401).send({
          statusCode: 401,
          error: "Unauthorized",
          message,
        });
      }
    }
  );

  // Get current user info (requires auth)
  fastify.get(
    "/me",
    { preHandler: [requireAuth] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { userId } = request.user;
        const user = await authService.getUserById(userId);

        return reply.send({
          success: true,
          data: { user },
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to get user";

        return reply.status(404).send({
          statusCode: 404,
          error: "Not Found",
          message,
        });
      }
    }
  );

  // Refresh/retrieve token
  fastify.post(
    "/token/refresh",
    { preHandler: [requireAuth] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { userId, tenantId, email, role, type, isMaster } = request.user;

        // Generate new token with all payload fields
        const newToken = fastify.jwt.sign({ userId, tenantId, email, role, type, isMaster });

        return reply.send({
          success: true,
          message: "Token refreshed",
          data: { token: newToken },
        });
      } catch (error) {
        return reply.status(500).send({
          statusCode: 500,
          error: "Internal Server Error",
          message: "Failed to refresh token",
        });
      }
    }
  );

  // Logout (invalidate token cache)
  fastify.post(
    "/logout",
    { preHandler: [requireAuth] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { userId } = request.user;
        await authService.logoutUser(userId);

        return reply.send({
          success: true,
          message: "Logged out successfully",
        });
      } catch (error) {
        return reply.status(500).send({
          statusCode: 500,
          error: "Internal Server Error",
          message: "Failed to logout",
        });
      }
    }
  );
}
