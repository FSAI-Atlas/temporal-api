/**
 * Script to create a master admin account
 * 
 * Usage:
 *   npx ts-node src/scripts/create-master-admin.ts
 * 
 * Or after build:
 *   node dist/scripts/create-master-admin.js
 */

import mongoose from "mongoose";
import { User, ApiKey, Tenant } from "../models";
import { config } from "../config";

async function createMasterAdmin() {
  const email = process.env.MASTER_ADMIN_EMAIL || "admin@temporal.local";
  const password = process.env.MASTER_ADMIN_PASSWORD || "Wasdxz123@.";
  const name = process.env.MASTER_ADMIN_NAME || "Master Admin";

  console.log("\n🔧 Creating Master Admin Account\n");

  try {
    // Connect to MongoDB
    console.log("Connecting to MongoDB...");
    await mongoose.connect(config.mongodb.uri);
    console.log("✓ Connected to MongoDB\n");

    // Check if master admin already exists
    const existingAdmin = await User.findOne({ role: "master" });
    if (existingAdmin) {
      console.log(`⚠️  Master admin already exists: ${existingAdmin.email}`);
      console.log("   If you need to reset, delete the user manually first.\n");
      
      // Show existing API key info
      const existingKey = await ApiKey.findOne({ userId: existingAdmin._id });
      if (existingKey) {
        console.log("Existing API Key:");
        console.log(`   API Key: ${existingKey.apiKey}`);
        console.log("   (Secret key is hidden for security)\n");
      }
      
      await mongoose.disconnect();
      return;
    }

    // Check if email is already in use
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      console.log(`❌ Email ${email} is already in use by another account.`);
      console.log("   Use a different email by setting MASTER_ADMIN_EMAIL env var.\n");
      await mongoose.disconnect();
      process.exit(1);
    }

    // Create a "system" tenant for master admin (optional, for organization)
    console.log("Creating system tenant...");
    const systemTenant = new Tenant({
      name: "System",
      description: "System tenant for master admin",
    });
    await systemTenant.save();
    console.log(`✓ System tenant created: ${systemTenant.tenantId}\n`);

    // Create master admin user
    console.log("Creating master admin user...");
    const masterAdmin = new User({
      tenantId: systemTenant._id, // Associate with system tenant
      email,
      password,
      name,
      role: "master",
    });
    await masterAdmin.save();
    console.log(`✓ Master admin created: ${email}\n`);

    // Create API key for master admin
    console.log("Creating API key...");
    const apiKey = new ApiKey({
      tenantId: systemTenant._id,
      userId: masterAdmin._id,
      name: "Master Admin Key",
    });
    await apiKey.save();

    // Display credentials
    console.log("═══════════════════════════════════════════════════════════════");
    console.log("                    MASTER ADMIN CREDENTIALS                    ");
    console.log("═══════════════════════════════════════════════════════════════");
    console.log("");
    console.log(`  Email:      ${email}`);
    console.log(`  Password:   ${password}`);
    console.log("");
    console.log(`  API Key:    ${apiKey.apiKey}`);
    console.log(`  Secret Key: ${apiKey.secretKey}`);
    console.log("");
    console.log("═══════════════════════════════════════════════════════════════");
    console.log("");
    console.log("⚠️  IMPORTANT: Save these credentials securely!");
    console.log("   The secret key will not be shown again.\n");
    console.log("To login via CLI:");
    console.log(`   workflow-cli login`);
    console.log(`   # Enter API Key and Secret Key when prompted\n`);
    console.log("As master admin, use --tenant flag to specify target tenant:");
    console.log(`   workflow-cli deploy ./my-workflow --tenant tenant_abc123\n`);

    await mongoose.disconnect();
    console.log("✓ Done!\n");
  } catch (error) {
    console.error("Error creating master admin:", error);
    await mongoose.disconnect();
    process.exit(1);
  }
}

createMasterAdmin();

