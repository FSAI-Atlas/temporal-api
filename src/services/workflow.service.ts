import mongoose from "mongoose";
import { Workflow } from "../models";
import { PaginationInput, WorkflowFiltersInput } from "../types";

// Get workflows for a tenant with pagination and filters
export async function getTenantWorkflows(
  tenantId: string,
  pagination: PaginationInput,
  filters: WorkflowFiltersInput
) {
  const query: Record<string, unknown> = {
    tenantId: new mongoose.Types.ObjectId(tenantId),
  };

  if (filters.namespace) {
    query.namespace = filters.namespace;
  }

  if (filters.name) {
    query.name = { $regex: filters.name, $options: "i" };
  }

  if (filters.isActive !== undefined) {
    query.isActive = filters.isActive;
  }

  const skip = (pagination.page - 1) * pagination.limit;

  const [workflows, total] = await Promise.all([
    Workflow.find(query)
      .populate("deployedBy", "name email")
      .sort({ deployedAt: -1 })
      .skip(skip)
      .limit(pagination.limit),
    Workflow.countDocuments(query),
  ]);

  return {
    workflows: workflows.map((w) => ({
      id: w._id.toString(),
      name: w.name,
      namespace: w.namespace,
      taskQueue: w.taskQueue,
      version: w.version,
      trigger: w.trigger,
      isActive: w.isActive,
      deployedAt: w.deployedAt,
      deployedBy: w.deployedBy,
      checksum: w.checksum,
    })),
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total,
      totalPages: Math.ceil(total / pagination.limit),
    },
  };
}

// Get a specific workflow by ID (within tenant)
export async function getWorkflowById(tenantId: string, workflowId: string) {
  const workflow = await Workflow.findOne({
    _id: new mongoose.Types.ObjectId(workflowId),
    tenantId: new mongoose.Types.ObjectId(tenantId),
  }).populate("deployedBy", "name email");

  if (!workflow) {
    throw new Error("Workflow not found");
  }

  return {
    id: workflow._id.toString(),
    name: workflow.name,
    namespace: workflow.namespace,
    taskQueue: workflow.taskQueue,
    version: workflow.version,
    trigger: workflow.trigger,
    isActive: workflow.isActive,
    deployedAt: workflow.deployedAt,
    deployedBy: workflow.deployedBy,
    checksum: workflow.checksum,
    minioPath: workflow.minioPath,
    createdAt: workflow.createdAt,
    updatedAt: workflow.updatedAt,
  };
}

// Get workflow by name (latest version within tenant)
export async function getWorkflowByName(tenantId: string, name: string) {
  const workflow = await Workflow.findOne({
    tenantId: new mongoose.Types.ObjectId(tenantId),
    name,
  })
    .populate("deployedBy", "name email")
    .sort({ deployedAt: -1 });

  if (!workflow) {
    throw new Error("Workflow not found");
  }

  return {
    id: workflow._id.toString(),
    name: workflow.name,
    namespace: workflow.namespace,
    taskQueue: workflow.taskQueue,
    version: workflow.version,
    trigger: workflow.trigger,
    isActive: workflow.isActive,
    deployedAt: workflow.deployedAt,
    deployedBy: workflow.deployedBy,
    checksum: workflow.checksum,
    minioPath: workflow.minioPath,
  };
}

// Get all versions of a workflow (within tenant)
export async function getWorkflowVersions(tenantId: string, name: string) {
  const workflows = await Workflow.find({
    tenantId: new mongoose.Types.ObjectId(tenantId),
    name,
  })
    .populate("deployedBy", "name email")
    .sort({ deployedAt: -1 });

  return workflows.map((w) => ({
    id: w._id.toString(),
    version: w.version,
    isActive: w.isActive,
    deployedAt: w.deployedAt,
    deployedBy: w.deployedBy,
    checksum: w.checksum,
  }));
}

// Register a new workflow deployment
export async function registerWorkflowDeployment(
  tenantId: string,
  userId: string, // User who is deploying
  data: {
    name: string;
    namespace: string;
    taskQueue: string;
    version: string;
    trigger: {
      type: "schedule" | "polling" | "webhook" | "manual";
      config?: Record<string, unknown>;
    };
    checksum: string;
    minioPath: string;
  }
) {
  const workflow = new Workflow({
    tenantId: new mongoose.Types.ObjectId(tenantId),
    deployedBy: new mongoose.Types.ObjectId(userId),
    ...data,
  });

  await workflow.save();

  return {
    id: workflow._id.toString(),
    name: workflow.name,
    namespace: workflow.namespace,
    taskQueue: workflow.taskQueue,
    version: workflow.version,
    trigger: workflow.trigger,
    deployedAt: workflow.deployedAt,
    checksum: workflow.checksum,
    minioPath: workflow.minioPath,
  };
}

// Deactivate a workflow (within tenant)
export async function deactivateWorkflow(tenantId: string, workflowId: string) {
  const workflow = await Workflow.findOneAndUpdate(
    {
      _id: new mongoose.Types.ObjectId(workflowId),
      tenantId: new mongoose.Types.ObjectId(tenantId),
    },
    { isActive: false },
    { new: true }
  );

  if (!workflow) {
    throw new Error("Workflow not found");
  }

  return {
    id: workflow._id.toString(),
    name: workflow.name,
    isActive: workflow.isActive,
  };
}

// Get workflow namespaces for a tenant
export async function getTenantNamespaces(tenantId: string) {
  const namespaces = await Workflow.distinct("namespace", {
    tenantId: new mongoose.Types.ObjectId(tenantId),
  });

  return namespaces;
}
