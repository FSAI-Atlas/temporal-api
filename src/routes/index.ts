import { FastifyInstance } from "fastify";
import { authRoutes } from "./auth.routes";
import { cliRoutes } from "./cli.routes";
import { userRoutes } from "./user.routes";
import { workflowRoutes } from "./workflow.routes";
import { hitlRoutes } from "./hitl.routes";
import { adminRoutes } from "./admin.routes";

export async function registerRoutes(fastify: FastifyInstance) {
  // Health check endpoint
  fastify.get("/health", async () => {
    return {
      status: "ok",
      timestamp: new Date().toISOString(),
    };
  });

  // Register route modules with prefixes
  await fastify.register(authRoutes, { prefix: "/auth" });
  await fastify.register(cliRoutes, { prefix: "/cli" });
  await fastify.register(userRoutes, { prefix: "/user" });
  await fastify.register(workflowRoutes, { prefix: "/workflows" });
  await fastify.register(hitlRoutes, { prefix: "/hitl" });
  await fastify.register(adminRoutes, { prefix: "/admin" }); // Master admin only
}
