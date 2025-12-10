import { z } from "zod";

// User registration schema - creates new tenant or joins existing
export const RegisterUserSchema = z.object({
  email: z.string().email("Invalid email format"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  name: z.string().min(2, "Name must be at least 2 characters"),
  // Optional: join existing tenant by invite code or create new one
  tenantName: z.string().min(2, "Tenant name must be at least 2 characters").optional(),
});

export type RegisterUserInput = z.infer<typeof RegisterUserSchema>;

// User login schema
export const LoginUserSchema = z.object({
  email: z.string().email("Invalid email format"),
  password: z.string().min(1, "Password is required"),
});

export type LoginUserInput = z.infer<typeof LoginUserSchema>;

// CLI login schema (using API key and secret)
export const CliLoginSchema = z.object({
  apiKey: z.string().min(1, "API key is required"),
  secretKey: z.string().min(1, "Secret key is required"),
});

export type CliLoginInput = z.infer<typeof CliLoginSchema>;

// Create API key schema
export const CreateApiKeySchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long"),
});

export type CreateApiKeyInput = z.infer<typeof CreateApiKeySchema>;

// HITL task creation schema
export const CreateHitlTaskSchema = z.object({
  workflowId: z.string().min(1),
  workflowRunId: z.string().min(1),
  taskToken: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  data: z.record(z.unknown()).optional(),
  expiresInMinutes: z.number().positive().default(60),
});

export type CreateHitlTaskInput = z.infer<typeof CreateHitlTaskSchema>;

// HITL task decision schema
export const HitlDecisionSchema = z.object({
  action: z.enum(["approve", "reject"]),
  comment: z.string().optional(),
});

export type HitlDecisionInput = z.infer<typeof HitlDecisionSchema>;

// JWT payload structure - includes tenantId for multi-tenancy
export interface JwtPayload {
  userId: string;
  tenantId: string | null; // null for master admin
  email: string;
  role: string;
  type: "user" | "cli";
  isMaster: boolean;
}

// Pagination params
export const PaginationSchema = z.object({
  page: z.coerce.number().positive().default(1),
  limit: z.coerce.number().positive().max(100).default(20),
});

export type PaginationInput = z.infer<typeof PaginationSchema>;

// Workflow filters
export const WorkflowFiltersSchema = z.object({
  namespace: z.string().optional(),
  name: z.string().optional(),
  isActive: z.coerce.boolean().optional(),
});

export type WorkflowFiltersInput = z.infer<typeof WorkflowFiltersSchema>;

// Register workflow deployment schema (called by CLI after deploy to MinIO)
export const RegisterWorkflowDeploymentSchema = z.object({
  name: z.string().min(1),
  namespace: z.string().default("default"),
  taskQueue: z.string().min(1),
  version: z.string().min(1),
  trigger: z.object({
    type: z.enum(["schedule", "polling", "webhook", "manual"]),
    config: z.record(z.unknown()).optional(),
  }),
  checksum: z.string().min(1),
  minioPath: z.string().min(1),
});

export type RegisterWorkflowDeploymentInput = z.infer<typeof RegisterWorkflowDeploymentSchema>;

// Tenant creation schema
export const CreateTenantSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  description: z.string().optional(),
});

export type CreateTenantInput = z.infer<typeof CreateTenantSchema>;

// Invite user to tenant schema
export const InviteUserSchema = z.object({
  email: z.string().email("Invalid email format"),
  role: z.enum(["admin", "member", "viewer"]).default("member"),
});

export type InviteUserInput = z.infer<typeof InviteUserSchema>;
