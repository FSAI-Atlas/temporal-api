import mongoose from "mongoose";
import { config } from "../config";
import { createLogger } from "../lib/logger";

const logger = createLogger("mongodb");

export async function connectMongo(): Promise<void> {
  try {
    await mongoose.connect(config.mongodb.uri);
    logger.info("Connected to MongoDB");
  } catch (error) {
    logger.error(error, "Failed to connect to MongoDB");
    throw error;
  }
}

export async function disconnectMongo(): Promise<void> {
  await mongoose.disconnect();
  logger.info("Disconnected from MongoDB");
}

