import { FastifyRequest, FastifyReply } from "fastify";
import { verifyUserToken, getTenantByTenantId } from "../services/auth.service";
import { Tenant } from "../models";

export async function requireAuth(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify();

    const { userId, isMaster, tenantId } = request.user;

    // Verify user is still active
    const isValid = await verifyUserToken(userId);

    if (!isValid) {
      return reply.status(401).send({
        statusCode: 401,
        error: "Unauthorized",
        message: "User account is disabled or not found",
      });
    }

    // For master admin, check if tenant override is provided
    if (isMaster) {
      const tenantOverride = (request.query as any)?.tenant || (request.headers as any)["x-tenant-id"];

      if (tenantOverride) {
        try {
          const tenant = await getTenantByTenantId(tenantOverride);
          // Store the effective tenant ID for use in routes
          (request as any).effectiveTenantId = tenant._id.toString();
        } catch {
          return reply.status(400).send({
            statusCode: 400,
            error: "Bad Request",
            message: `Tenant not found: ${tenantOverride}`,
          });
        }
      }
    }

    // Set effective tenant ID (either from override or from JWT)
    if (!(request as any).effectiveTenantId) {
      (request as any).effectiveTenantId = tenantId;
    }
  } catch (err) {
    return reply.status(401).send({
      statusCode: 401,
      error: "Unauthorized",
      message: "Invalid or expired token",
    });
  }
}

// Middleware to require master admin role
export async function requireMaster(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify();

    const { userId, isMaster } = request.user;

    // Verify user is still active
    const isValid = await verifyUserToken(userId);

    if (!isValid) {
      return reply.status(401).send({
        statusCode: 401,
        error: "Unauthorized",
        message: "User account is disabled or not found",
      });
    }

    if (!isMaster) {
      return reply.status(403).send({
        statusCode: 403,
        error: "Forbidden",
        message: "Master admin access required",
      });
    }
  } catch (err) {
    return reply.status(401).send({
      statusCode: 401,
      error: "Unauthorized",
      message: "Invalid or expired token",
    });
  }
}

// Helper to get effective tenant ID (considers master admin override)
export function getEffectiveTenantId(request: FastifyRequest): string | null {
  // First check if there's an override (set by requireAuth for master)
  const override = (request as any).effectiveTenantId;
  if (override) {
    return override;
  }

  // Fall back to JWT tenant
  return request.user?.tenantId || null;
}

// Helper to check if request requires tenant
export function requireTenantId(request: FastifyRequest, reply: FastifyReply): string | null {
  const tenantId = getEffectiveTenantId(request);

  if (!tenantId) {
    reply.status(400).send({
      statusCode: 400,
      error: "Bad Request",
      message: "Tenant ID is required. Use --tenant flag or X-Tenant-Id header.",
    });
    return null;
  }

  return tenantId;
}

export async function optionalAuth(request: FastifyRequest, reply: FastifyReply) {
  await request.jwtVerify();
}
