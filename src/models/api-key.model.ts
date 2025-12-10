import mongoose, { Document, Schema } from "mongoose";
import { customAlphabet } from "nanoid";

// Generate a secure API key with a custom alphabet
const generateApiKey = customAlphabet(
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz",
  48
);

const generateSecretKey = customAlphabet(
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz",
  64
);

export interface IApiKey extends Document {
  _id: mongoose.Types.ObjectId;
  tenantId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId; // User who created this key
  name: string;
  apiKey: string;
  secretKey: string;
  isActive: boolean;
  lastUsedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const apiKeySchema = new Schema<IApiKey>(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: "Tenant",
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    apiKey: {
      type: String,
      required: true,
      unique: true,
      default: () => `tk_${generateApiKey()}`,
    },
    secretKey: {
      type: String,
      required: true,
      default: () => `sk_${generateSecretKey()}`,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastUsedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Index for tenant API keys lookup
apiKeySchema.index({ tenantId: 1 });

// Index for user's API keys
apiKeySchema.index({ userId: 1 });

// Hide secretKey by default in queries, only show when explicitly needed
apiKeySchema.set("toJSON", {
  transform: (_doc, ret) => {
    const { secretKey, ...rest } = ret;
    return rest;
  },
});

export const ApiKey = mongoose.model<IApiKey>("ApiKey", apiKeySchema);

// Helper to create a new API key for a user
export async function createApiKeyForUser(
  tenantId: mongoose.Types.ObjectId,
  userId: mongoose.Types.ObjectId,
  name: string
): Promise<IApiKey> {
  const apiKey = new ApiKey({
    tenantId,
    userId,
    name,
  });

  await apiKey.save();
  return apiKey;
}
