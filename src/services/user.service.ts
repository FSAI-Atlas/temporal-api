import mongoose from "mongoose";
import { ApiKey, createApiKeyForUser, User, Tenant } from "../models";
import { CreateApiKeyInput } from "../types";

// Get all API keys for a tenant (without secrets)
export async function getTenantApiKeys(tenantId: string) {
  const apiKeys = await ApiKey.find({
    tenantId: new mongoose.Types.ObjectId(tenantId),
  })
    .populate("userId", "name email")
    .sort({ createdAt: -1 });

  return apiKeys.map((key) => ({
    id: key._id.toString(),
    name: key.name,
    apiKey: key.apiKey,
    isActive: key.isActive,
    lastUsedAt: key.lastUsedAt,
    createdBy: key.userId,
    createdAt: key.createdAt,
  }));
}

// Get API key with secret (only when creating or explicitly requested)
export async function getApiKeyWithSecret(tenantId: string, userId: string, apiKeyId: string) {
  const apiKey = await ApiKey.findOne({
    _id: new mongoose.Types.ObjectId(apiKeyId),
    tenantId: new mongoose.Types.ObjectId(tenantId),
  });

  if (!apiKey) {
    throw new Error("API key not found");
  }

  return {
    id: apiKey._id.toString(),
    name: apiKey.name,
    apiKey: apiKey.apiKey,
    secretKey: apiKey.secretKey,
    isActive: apiKey.isActive,
    lastUsedAt: apiKey.lastUsedAt,
    createdAt: apiKey.createdAt,
  };
}

// Create a new API key for tenant (by user)
export async function createApiKey(tenantId: string, userId: string, input: CreateApiKeyInput) {
  const tenantObjectId = new mongoose.Types.ObjectId(tenantId);
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const apiKey = await createApiKeyForUser(tenantObjectId, userObjectId, input.name);

  // Return with secret (only time it's shown)
  return {
    id: apiKey._id.toString(),
    name: apiKey.name,
    apiKey: apiKey.apiKey,
    secretKey: apiKey.secretKey,
    isActive: apiKey.isActive,
    createdAt: apiKey.createdAt,
  };
}

// Deactivate an API key (within tenant)
export async function deactivateApiKey(tenantId: string, apiKeyId: string) {
  const apiKey = await ApiKey.findOneAndUpdate(
    {
      _id: new mongoose.Types.ObjectId(apiKeyId),
      tenantId: new mongoose.Types.ObjectId(tenantId),
    },
    { isActive: false },
    { new: true }
  );

  if (!apiKey) {
    throw new Error("API key not found");
  }

  return {
    id: apiKey._id.toString(),
    name: apiKey.name,
    apiKey: apiKey.apiKey,
    isActive: apiKey.isActive,
  };
}

// Reactivate an API key (within tenant)
export async function reactivateApiKey(tenantId: string, apiKeyId: string) {
  const apiKey = await ApiKey.findOneAndUpdate(
    {
      _id: new mongoose.Types.ObjectId(apiKeyId),
      tenantId: new mongoose.Types.ObjectId(tenantId),
    },
    { isActive: true },
    { new: true }
  );

  if (!apiKey) {
    throw new Error("API key not found");
  }

  return {
    id: apiKey._id.toString(),
    name: apiKey.name,
    apiKey: apiKey.apiKey,
    isActive: apiKey.isActive,
  };
}

// Delete an API key permanently (within tenant)
export async function deleteApiKey(tenantId: string, apiKeyId: string) {
  const result = await ApiKey.deleteOne({
    _id: new mongoose.Types.ObjectId(apiKeyId),
    tenantId: new mongoose.Types.ObjectId(tenantId),
  });

  if (result.deletedCount === 0) {
    throw new Error("API key not found");
  }

  return { success: true };
}

// Regenerate API key secret (within tenant)
export async function regenerateApiKeySecret(tenantId: string, apiKeyId: string) {
  const { customAlphabet } = await import("nanoid");

  const generateSecretKey = customAlphabet(
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz",
    64
  );

  const newSecret = `sk_${generateSecretKey()}`;

  const apiKey = await ApiKey.findOneAndUpdate(
    {
      _id: new mongoose.Types.ObjectId(apiKeyId),
      tenantId: new mongoose.Types.ObjectId(tenantId),
    },
    { secretKey: newSecret },
    { new: true }
  );

  if (!apiKey) {
    throw new Error("API key not found");
  }

  return {
    id: apiKey._id.toString(),
    name: apiKey.name,
    apiKey: apiKey.apiKey,
    secretKey: newSecret,
    isActive: apiKey.isActive,
  };
}

// Get users in a tenant
export async function getTenantUsers(tenantId: string) {
  const users = await User.find({
    tenantId: new mongoose.Types.ObjectId(tenantId),
  }).sort({ createdAt: -1 });

  return users.map((user) => ({
    id: user._id.toString(),
    email: user.email,
    name: user.name,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  }));
}

// Get tenant info
export async function getTenantInfo(tenantId: string) {
  const tenant = await Tenant.findById(tenantId);

  if (!tenant) {
    throw new Error("Tenant not found");
  }

  const userCount = await User.countDocuments({ tenantId: tenant._id });
  const workflowCount = await mongoose.model("Workflow").countDocuments({ tenantId: tenant._id });

  return {
    id: tenant._id.toString(),
    tenantId: tenant.tenantId,
    name: tenant.name,
    description: tenant.description,
    isActive: tenant.isActive,
    settings: tenant.settings,
    stats: {
      users: userCount,
      workflows: workflowCount,
    },
    createdAt: tenant.createdAt,
  };
}
