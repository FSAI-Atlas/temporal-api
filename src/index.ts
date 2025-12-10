import { buildApp } from "./app";
import { connectMongo, disconnectMongo, disconnectRedis, getRedisClient } from "./db";
import { config } from "./config";
import logger from "./lib/logger";

async function main() {
  logger.info("Starting Temporal API...");

  // Connect to databases
  await connectMongo();

  // Initialize Redis connection
  getRedisClient();

  // Build and start the Fastify app
  const app = await buildApp();

  try {
    await app.listen({
      port: config.server.port,
      host: config.server.host,
    });

    logger.info(`Server running at http://${config.server.host}:${config.server.port}`);
    logger.info("API Routes available:");
    logger.info("  POST   /auth/register          - Register a new user");
    logger.info("  POST   /auth/login             - Login with email/password");
    logger.info("  GET    /auth/me                - Get current user info");
    logger.info("  POST   /cli/login              - CLI login with API key");
    logger.info("  GET    /user/api-keys          - Get user API keys");
    logger.info("  GET    /workflows              - Get user workflows");
    logger.info("  POST   /workflows/register     - Register workflow deployment");
    logger.info("  GET    /hitl/tasks/pending     - Get pending HITL tasks");
  } catch (err) {
    logger.error(err, "Failed to start server");
    process.exit(1);
  }
}

async function shutdown() {
  logger.info("Shutting down gracefully...");

  try {
    await disconnectMongo();
    await disconnectRedis();
    logger.info("Shutdown complete");
    process.exit(0);
  } catch (error) {
    logger.error(error, "Error during shutdown");
    process.exit(1);
  }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

main().catch((error) => {
  logger.fatal(error, "Fatal error");
  process.exit(1);
});
