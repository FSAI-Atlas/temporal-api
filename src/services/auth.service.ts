import { FastifyInstance } from "fastify";
import { User, ApiKey, Tenant } from "../models"; // ApiKey still needed for CLI login
import { RegisterUserInput, LoginUserInput, CliLoginInput, JwtPayload } from "../types";
import { cacheToken, invalidateAllUserCaches } from "./cache.service";

// Register a new user - creates a new tenant or uses provided tenant name
export async function registerUser(input: RegisterUserInput) {
  const existingUser = await User.findOne({ email: input.email });

  if (existingUser) {
    throw new Error("Email already registered");
  }

  // Create a new tenant for this user
  const tenantName = input.tenantName || `${input.name}'s Workspace`;
  const tenant = new Tenant({
    name: tenantName,
    description: `Workspace created for ${input.name}`,
  });

  await tenant.save();

  // Create user as owner of the new tenant
  const user = new User({
    tenantId: tenant._id,
    email: input.email,
    password: input.password,
    name: input.name,
    role: "owner",
  });

  await user.save();

  return {
    user: user.toJSON(),
    tenant: {
      id: tenant._id.toString(),
      tenantId: tenant.tenantId,
      name: tenant.name,
    },
  };
}

// Login user with email and password
export async function loginUser(input: LoginUserInput, fastify: FastifyInstance) {
  const user = await User.findOne({ email: input.email });

  if (!user) {
    throw new Error("Invalid credentials");
  }

  if (!user.isActive) {
    throw new Error("Account is disabled");
  }

  const isValidPassword = await user.comparePassword(input.password);

  if (!isValidPassword) {
    throw new Error("Invalid credentials");
  }

  const isMaster = user.role === "master";

  // Master admin doesn't need a tenant
  let tenant = null;
  if (!isMaster) {
    tenant = await Tenant.findById(user.tenantId);

    if (!tenant || !tenant.isActive) {
      throw new Error("Tenant is disabled");
    }
  }

  const payload: JwtPayload = {
    userId: user._id.toString(),
    tenantId: tenant ? tenant._id.toString() : null,
    email: user.email,
    role: user.role,
    type: "user",
    isMaster,
  };

  const token = fastify.jwt.sign(payload);

  // Cache the token
  await cacheToken(user._id.toString(), token);

  return {
    token,
    user: user.toJSON(),
    tenant: tenant ? {
      id: tenant._id.toString(),
      tenantId: tenant.tenantId,
      name: tenant.name,
    } : null,
    isMaster,
  };
}

// Login via CLI using API key and secret
export async function loginCli(input: CliLoginInput, fastify: FastifyInstance) {
  const apiKeyDoc = await ApiKey.findOne({
    apiKey: input.apiKey,
    isActive: true,
  });

  if (!apiKeyDoc) {
    throw new Error("Invalid API key");
  }

  // Verify secret key
  if (apiKeyDoc.secretKey !== input.secretKey) {
    throw new Error("Invalid secret key");
  }

  // Get user
  const user = await User.findById(apiKeyDoc.userId);

  if (!user || !user.isActive) {
    throw new Error("User account is disabled");
  }

  const isMaster = user.role === "master";

  // Get tenant (master admin may not have one)
  let tenant = null;
  if (apiKeyDoc.tenantId) {
    tenant = await Tenant.findById(apiKeyDoc.tenantId);

    if (!isMaster && (!tenant || !tenant.isActive)) {
      throw new Error("Tenant is disabled");
    }
  }

  // Update last used timestamp
  apiKeyDoc.lastUsedAt = new Date();
  await apiKeyDoc.save();

  const payload: JwtPayload = {
    userId: user._id.toString(),
    tenantId: tenant ? tenant._id.toString() : null,
    email: user.email,
    role: user.role,
    type: "cli",
    isMaster,
  };

  const token = fastify.jwt.sign(payload);

  return {
    token,
    user: {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
    },
    tenant: tenant ? {
      id: tenant._id.toString(),
      tenantId: tenant.tenantId,
      name: tenant.name,
    } : null,
    isMaster,
  };
}

// Logout user (invalidate cache)
export async function logoutUser(userId: string): Promise<void> {
  await invalidateAllUserCaches(userId);
}

// Get user by ID with tenant info
export async function getUserById(userId: string) {
  const user = await User.findById(userId);

  if (!user) {
    throw new Error("User not found");
  }

  let tenant = null;
  if (user.tenantId) {
    tenant = await Tenant.findById(user.tenantId);
  }

  return {
    ...user.toJSON(),
    tenant: tenant ? {
      id: tenant._id.toString(),
      tenantId: tenant.tenantId,
      name: tenant.name,
    } : null,
    isMaster: user.role === "master",
  };
}

// Verify token is still valid (check cache)
export async function verifyUserToken(userId: string): Promise<boolean> {
  const user = await User.findById(userId);
  return user !== null && user.isActive;
}

// Get tenant by ID
export async function getTenantById(tenantId: string) {
  const tenant = await Tenant.findById(tenantId);

  if (!tenant) {
    throw new Error("Tenant not found");
  }

  return tenant;
}

// Get tenant by tenantId string (e.g., "tenant_abc123")
export async function getTenantByTenantId(tenantIdString: string) {
  const tenant = await Tenant.findOne({ tenantId: tenantIdString });

  if (!tenant) {
    throw new Error("Tenant not found");
  }

  return tenant;
}

// List all tenants (for master admin)
export async function listAllTenants() {
  const tenants = await Tenant.find().sort({ createdAt: -1 });

  return tenants.map((t) => ({
    id: t._id.toString(),
    tenantId: t.tenantId,
    name: t.name,
    description: t.description,
    isActive: t.isActive,
    createdAt: t.createdAt,
  }));
}
