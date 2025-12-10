/**
 * Migration script to add tenantId to existing data
 * 
 * This script:
 * 1. Creates a tenant for each user that doesn't have one
 * 2. Updates all ApiKeys to have tenantId
 * 3. Updates all Workflows to have tenantId
 * 4. Updates all HitlTasks to have tenantId
 * 
 * Usage:
 *   npx ts-node src/scripts/migrate-to-tenants.ts
 */

import mongoose from "mongoose";
import { config } from "../config";

async function migrate() {
  console.log("\n🔄 Migration: Adding tenantId to existing data\n");

  try {
    // Connect to MongoDB
    console.log("Connecting to MongoDB...");
    await mongoose.connect(config.mongodb.uri);
    console.log("✓ Connected to MongoDB\n");

    const db = mongoose.connection.db;
    if (!db) {
      throw new Error("Database connection not established");
    }

    // Get collections
    const usersCollection = db.collection("users");
    const tenantsCollection = db.collection("tenants");
    const apiKeysCollection = db.collection("apikeys");
    const workflowsCollection = db.collection("workflows");
    const hitlTasksCollection = db.collection("hitltasks");

    // Find users without tenantId
    const usersWithoutTenant = await usersCollection.find({ tenantId: { $exists: false } }).toArray();
    console.log(`Found ${usersWithoutTenant.length} users without tenantId`);

    for (const user of usersWithoutTenant) {
      console.log(`\nProcessing user: ${user.email}`);

      // Create tenant for user
      const tenantId = `tenant_${generateId()}`;
      const tenant = {
        tenantId,
        name: `${user.name}'s Workspace`,
        description: `Migrated workspace for ${user.name}`,
        isActive: true,
        settings: {
          maxWorkflows: 100,
          maxApiKeys: 10,
          allowedNamespaces: ["default"],
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const tenantResult = await tenantsCollection.insertOne(tenant);
      console.log(`  ✓ Created tenant: ${tenantId}`);

      // Update user with tenantId and role
      await usersCollection.updateOne(
        { _id: user._id },
        {
          $set: {
            tenantId: tenantResult.insertedId,
            role: "owner",
          },
        }
      );
      console.log(`  ✓ Updated user with tenantId`);

      // Update user's API keys
      const apiKeysUpdated = await apiKeysCollection.updateMany(
        { userId: user._id, tenantId: { $exists: false } },
        { $set: { tenantId: tenantResult.insertedId } }
      );
      console.log(`  ✓ Updated ${apiKeysUpdated.modifiedCount} API keys`);

      // Update user's workflows (userId -> tenantId migration)
      const workflowsUpdated = await workflowsCollection.updateMany(
        { userId: user._id },
        {
          $set: {
            tenantId: tenantResult.insertedId,
            deployedBy: user._id,
          },
          $unset: { userId: "" },
        }
      );
      console.log(`  ✓ Updated ${workflowsUpdated.modifiedCount} workflows`);

      // Update user's HITL tasks (userId -> tenantId migration)
      const hitlTasksUpdated = await hitlTasksCollection.updateMany(
        { userId: user._id },
        {
          $set: { tenantId: tenantResult.insertedId },
          $unset: { userId: "" },
        }
      );
      console.log(`  ✓ Updated ${hitlTasksUpdated.modifiedCount} HITL tasks`);
    }

    // Handle orphaned API keys (without tenantId but with userId)
    const orphanedApiKeys = await apiKeysCollection.find({
      tenantId: { $exists: false },
      userId: { $exists: true },
    }).toArray();

    if (orphanedApiKeys.length > 0) {
      console.log(`\nFound ${orphanedApiKeys.length} orphaned API keys`);

      for (const apiKey of orphanedApiKeys) {
        const user = await usersCollection.findOne({ _id: apiKey.userId });
        if (user && user.tenantId) {
          await apiKeysCollection.updateOne(
            { _id: apiKey._id },
            { $set: { tenantId: user.tenantId } }
          );
          console.log(`  ✓ Fixed API key: ${apiKey.apiKey.substring(0, 20)}...`);
        } else {
          console.log(`  ⚠️  Could not fix API key (user not found): ${apiKey._id}`);
        }
      }
    }

    // Summary
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("                       MIGRATION COMPLETE                        ");
    console.log("═══════════════════════════════════════════════════════════════");

    const stats = {
      tenants: await tenantsCollection.countDocuments(),
      users: await usersCollection.countDocuments(),
      usersWithTenant: await usersCollection.countDocuments({ tenantId: { $exists: true } }),
      apiKeys: await apiKeysCollection.countDocuments(),
      apiKeysWithTenant: await apiKeysCollection.countDocuments({ tenantId: { $exists: true } }),
    };

    console.log(`\nTenants:        ${stats.tenants}`);
    console.log(`Users:          ${stats.users} (${stats.usersWithTenant} with tenant)`);
    console.log(`API Keys:       ${stats.apiKeys} (${stats.apiKeysWithTenant} with tenant)`);

    if (stats.users !== stats.usersWithTenant) {
      console.log(chalk.yellow(`\n⚠️  ${stats.users - stats.usersWithTenant} users still without tenant`));
    }

    if (stats.apiKeys !== stats.apiKeysWithTenant) {
      console.log(chalk.yellow(`\n⚠️  ${stats.apiKeys - stats.apiKeysWithTenant} API keys still without tenant`));
    }

    await mongoose.disconnect();
    console.log("\n✓ Done!\n");
  } catch (error) {
    console.error("Migration failed:", error);
    await mongoose.disconnect();
    process.exit(1);
  }
}

function generateId(): string {
  const chars = "0123456789abcdefghijklmnopqrstuvwxyz";
  let result = "";
  for (let i = 0; i < 12; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Simple chalk replacement for colors
const chalk = {
  yellow: (s: string) => `\x1b[33m${s}\x1b[0m`,
};

migrate();

