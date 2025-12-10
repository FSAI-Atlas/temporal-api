import mongoose from "mongoose";
import { HitlTask, HitlTaskStatus } from "../models";
import { CreateHitlTaskInput, HitlDecisionInput, PaginationInput } from "../types";

// Create a new HITL task (within tenant)
export async function createHitlTask(tenantId: string, input: CreateHitlTaskInput) {
  const expiresAt = new Date();
  expiresAt.setMinutes(expiresAt.getMinutes() + (input.expiresInMinutes || 60));

  const task = new HitlTask({
    tenantId: new mongoose.Types.ObjectId(tenantId),
    workflowId: input.workflowId,
    workflowRunId: input.workflowRunId,
    taskToken: input.taskToken,
    title: input.title,
    description: input.description || "",
    data: input.data || {},
    expiresAt,
  });

  await task.save();

  return {
    id: task._id.toString(),
    workflowId: task.workflowId,
    workflowRunId: task.workflowRunId,
    title: task.title,
    description: task.description,
    data: task.data,
    status: task.status,
    expiresAt: task.expiresAt,
    createdAt: task.createdAt,
  };
}

// Get pending HITL tasks for a tenant
export async function getPendingTasks(tenantId: string, pagination: PaginationInput) {
  const query = {
    tenantId: new mongoose.Types.ObjectId(tenantId),
    status: "pending" as HitlTaskStatus,
    expiresAt: { $gt: new Date() },
  };

  const skip = (pagination.page - 1) * pagination.limit;

  const [tasks, total] = await Promise.all([
    HitlTask.find(query).sort({ createdAt: -1 }).skip(skip).limit(pagination.limit),
    HitlTask.countDocuments(query),
  ]);

  return {
    tasks: tasks.map((t) => ({
      id: t._id.toString(),
      workflowId: t.workflowId,
      workflowRunId: t.workflowRunId,
      title: t.title,
      description: t.description,
      data: t.data,
      status: t.status,
      expiresAt: t.expiresAt,
      createdAt: t.createdAt,
    })),
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total,
      totalPages: Math.ceil(total / pagination.limit),
    },
  };
}

// Get all HITL tasks for a tenant (with status filter)
export async function getTenantTasks(
  tenantId: string,
  pagination: PaginationInput,
  status?: HitlTaskStatus
) {
  const query: Record<string, unknown> = {
    tenantId: new mongoose.Types.ObjectId(tenantId),
  };

  if (status) {
    query.status = status;
  }

  const skip = (pagination.page - 1) * pagination.limit;

  const [tasks, total] = await Promise.all([
    HitlTask.find(query)
      .populate("decision.decidedBy", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pagination.limit),
    HitlTask.countDocuments(query),
  ]);

  return {
    tasks: tasks.map((t) => ({
      id: t._id.toString(),
      workflowId: t.workflowId,
      workflowRunId: t.workflowRunId,
      title: t.title,
      description: t.description,
      data: t.data,
      status: t.status,
      decision: t.decision,
      expiresAt: t.expiresAt,
      createdAt: t.createdAt,
    })),
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total,
      totalPages: Math.ceil(total / pagination.limit),
    },
  };
}

// Get a specific HITL task (within tenant)
export async function getTaskById(tenantId: string, taskId: string) {
  const task = await HitlTask.findOne({
    _id: new mongoose.Types.ObjectId(taskId),
    tenantId: new mongoose.Types.ObjectId(tenantId),
  }).populate("decision.decidedBy", "name email");

  if (!task) {
    throw new Error("Task not found");
  }

  return {
    id: task._id.toString(),
    workflowId: task.workflowId,
    workflowRunId: task.workflowRunId,
    taskToken: task.taskToken,
    title: task.title,
    description: task.description,
    data: task.data,
    status: task.status,
    decision: task.decision,
    expiresAt: task.expiresAt,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
}

// Make a decision on a HITL task (within tenant, by user)
export async function makeDecision(
  tenantId: string,
  userId: string,
  taskId: string,
  input: HitlDecisionInput
) {
  const task = await HitlTask.findOne({
    _id: new mongoose.Types.ObjectId(taskId),
    tenantId: new mongoose.Types.ObjectId(tenantId),
  });

  if (!task) {
    throw new Error("Task not found");
  }

  if (task.status !== "pending") {
    throw new Error(`Task has already been ${task.status}`);
  }

  if (task.expiresAt < new Date()) {
    // Update status to expired
    task.status = "expired";
    await task.save();
    throw new Error("Task has expired");
  }

  const newStatus: HitlTaskStatus = input.action === "approve" ? "approved" : "rejected";

  task.status = newStatus;
  task.decision = {
    action: input.action,
    comment: input.comment,
    decidedBy: new mongoose.Types.ObjectId(userId),
    decidedAt: new Date(),
  };

  await task.save();

  return {
    id: task._id.toString(),
    workflowId: task.workflowId,
    workflowRunId: task.workflowRunId,
    taskToken: task.taskToken,
    status: task.status,
    decision: task.decision,
  };
}

// Get task statistics for a tenant
export async function getTaskStats(tenantId: string) {
  const tenantObjectId = new mongoose.Types.ObjectId(tenantId);

  const [pending, approved, rejected, expired] = await Promise.all([
    HitlTask.countDocuments({
      tenantId: tenantObjectId,
      status: "pending",
      expiresAt: { $gt: new Date() },
    }),
    HitlTask.countDocuments({ tenantId: tenantObjectId, status: "approved" }),
    HitlTask.countDocuments({ tenantId: tenantObjectId, status: "rejected" }),
    HitlTask.countDocuments({
      tenantId: tenantObjectId,
      $or: [{ status: "expired" }, { status: "pending", expiresAt: { $lte: new Date() } }],
    }),
  ]);

  return {
    pending,
    approved,
    rejected,
    expired,
    total: pending + approved + rejected + expired,
  };
}

// Expire old pending tasks (can be called by a scheduler)
export async function expireOldTasks(): Promise<number> {
  const result = await HitlTask.updateMany(
    {
      status: "pending",
      expiresAt: { $lte: new Date() },
    },
    {
      status: "expired",
    }
  );

  return result.modifiedCount;
}
