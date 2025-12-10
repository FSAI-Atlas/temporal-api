import mongoose, { Document, Schema } from "mongoose";
import { customAlphabet } from "nanoid";

// Generate a unique tenant ID
const generateTenantId = customAlphabet(
  "0123456789abcdefghijklmnopqrstuvwxyz",
  12
);

export interface ITenant extends Document {
  _id: mongoose.Types.ObjectId;
  tenantId: string; // Human-readable unique identifier (e.g., "tenant_abc123")
  name: string;
  description?: string;
  isActive: boolean;
  settings: {
    maxWorkflows?: number;
    maxApiKeys?: number;
    allowedNamespaces?: string[];
  };
  createdAt: Date;
  updatedAt: Date;
}

const tenantSchema = new Schema<ITenant>(
  {
    tenantId: {
      type: String,
      required: true,
      unique: true,
      default: () => `tenant_${generateTenantId()}`,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    settings: {
      maxWorkflows: {
        type: Number,
        default: 100,
      },
      maxApiKeys: {
        type: Number,
        default: 10,
      },
      allowedNamespaces: {
        type: [String],
        default: ["default"],
      },
    },
  },
  {
    timestamps: true,
  }
);

// Index for tenant lookup
tenantSchema.index({ tenantId: 1 });

export const Tenant = mongoose.model<ITenant>("Tenant", tenantSchema);

// Helper to create a new tenant
export async function createTenant(
  name: string,
  description?: string
): Promise<ITenant> {
  const tenant = new Tenant({
    name,
    description,
  });

  await tenant.save();
  return tenant;
}

