import mongoose, { Document, Schema } from "mongoose";

export interface IWorkflow extends Document {
  _id: mongoose.Types.ObjectId;
  tenantId: mongoose.Types.ObjectId;
  deployedBy: mongoose.Types.ObjectId; // User who deployed this version
  name: string;
  namespace: string;
  taskQueue: string;
  version: string;
  trigger: {
    type: "schedule" | "polling" | "webhook" | "manual";
    config?: Record<string, unknown>;
  };
  isActive: boolean;
  deployedAt: Date;
  checksum: string;
  minioPath: string;
  createdAt: Date;
  updatedAt: Date;
}

const workflowSchema = new Schema<IWorkflow>(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: "Tenant",
      required: true,
      index: true,
    },
    deployedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    namespace: {
      type: String,
      required: true,
      default: "default",
    },
    taskQueue: {
      type: String,
      required: true,
    },
    version: {
      type: String,
      required: true,
    },
    trigger: {
      type: {
        type: String,
        enum: ["schedule", "polling", "webhook", "manual"],
        required: true,
      },
      config: {
        type: Schema.Types.Mixed,
        default: {},
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    deployedAt: {
      type: Date,
      default: Date.now,
    },
    checksum: {
      type: String,
      required: true,
    },
    minioPath: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for tenant workflows lookup
workflowSchema.index({ tenantId: 1, name: 1 });

// Index for namespace filtering within tenant
workflowSchema.index({ tenantId: 1, namespace: 1 });

// Index for version history
workflowSchema.index({ tenantId: 1, name: 1, version: 1 });

export const Workflow = mongoose.model<IWorkflow>("Workflow", workflowSchema);
