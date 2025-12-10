import mongoose, { Document, Schema } from "mongoose";

export type HitlTaskStatus = "pending" | "approved" | "rejected" | "expired";

export interface IHitlTask extends Document {
  _id: mongoose.Types.ObjectId;
  tenantId: mongoose.Types.ObjectId;
  workflowId: string;
  workflowRunId: string;
  taskToken: string;
  title: string;
  description: string;
  data: Record<string, unknown>;
  status: HitlTaskStatus;
  decision: {
    action: string;
    comment?: string;
    decidedBy?: mongoose.Types.ObjectId;
    decidedAt?: Date;
  } | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const hitlTaskSchema = new Schema<IHitlTask>(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: "Tenant",
      required: true,
      index: true,
    },
    workflowId: {
      type: String,
      required: true,
    },
    workflowRunId: {
      type: String,
      required: true,
    },
    taskToken: {
      type: String,
      required: true,
      unique: true,
    },
    title: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      default: "",
    },
    data: {
      type: Schema.Types.Mixed,
      default: {},
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "expired"],
      default: "pending",
    },
    decision: {
      action: String,
      comment: String,
      decidedBy: {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
      decidedAt: Date,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Index for pending tasks lookup within tenant
hitlTaskSchema.index({ tenantId: 1, status: 1 });

// Index for expiration check
hitlTaskSchema.index({ status: 1, expiresAt: 1 });

// Index for workflow lookup within tenant
hitlTaskSchema.index({ tenantId: 1, workflowId: 1, workflowRunId: 1 });

export const HitlTask = mongoose.model<IHitlTask>("HitlTask", hitlTaskSchema);
