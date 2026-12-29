import "dotenv/config";
import { PrismaClient, UserStatus } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import argon2 from "argon2";

// ============================================
// DATABASE CONNECTION
// ============================================

const connectionString = process.env.DIRECT_URL;

if (!connectionString) {
  throw new Error("DIRECT_URL is not defined");
}

// ============================================
// INITIAL ADMIN CONFIGURATION
// ============================================

const adminNameValue = process.env.INITIAL_ADMIN_NAME;
const adminEmailValue = process.env.INITIAL_ADMIN_EMAIL;
const adminPasswordValue = process.env.INITIAL_ADMIN_PASSWORD;

if (!adminNameValue || !adminEmailValue || !adminPasswordValue) {
  throw new Error("Initial admin environment variables are required");
}

const adminName: string = adminNameValue.trim();
const adminEmail: string = adminEmailValue.trim().toLowerCase();
const adminPassword: string = adminPasswordValue;

if (!adminName || !adminEmail || !adminPassword) {
  throw new Error("Initial admin environment variables cannot be empty");
}

if (adminPassword.length < 12) {
  throw new Error("Initial admin password must be at least 12 characters");
}

// ============================================
// PRISMA CLIENT
// ============================================

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

// ============================================
// SYSTEM PERMISSIONS
// ============================================

const permissions = [
  { key: "dashboard.view", name: "View Dashboard", group: "DASHBOARD" },

  { key: "user.view", name: "View Users", group: "USERS" },
  { key: "user.create", name: "Create Users", group: "USERS" },
  { key: "user.update", name: "Update Users", group: "USERS" },
  { key: "user.delete", name: "Delete Users", group: "USERS" },
  { key: "user.manage_roles", name: "Manage User Roles", group: "USERS" },

  { key: "role.view", name: "View Roles", group: "ROLES" },
  { key: "role.create", name: "Create Roles", group: "ROLES" },
  { key: "role.update", name: "Update Roles", group: "ROLES" },
  { key: "role.delete", name: "Delete Roles", group: "ROLES" },

  { key: "permission.view", name: "View Permissions", group: "PERMISSIONS" },
  {
    key: "permission.manage",
    name: "Manage Permissions",
    group: "PERMISSIONS",
  },

  { key: "article.view", name: "View Articles", group: "ARTICLES" },
  { key: "article.create", name: "Create Articles", group: "ARTICLES" },
  { key: "article.update", name: "Update Articles", group: "ARTICLES" },
  { key: "article.delete", name: "Delete Articles", group: "ARTICLES" },
  { key: "article.publish", name: "Publish Articles", group: "ARTICLES" },

  { key: "category.manage", name: "Manage Categories", group: "CONTENT" },
  { key: "tag.manage", name: "Manage Tags", group: "CONTENT" },
  { key: "author.manage", name: "Manage Authors", group: "CONTENT" },

  { key: "media.manage", name: "Manage Media", group: "MEDIA" },

  {
    key: "affiliate.manage",
    name: "Manage Affiliate Links",
    group: "AFFILIATE",
  },

  { key: "page.manage", name: "Manage Pages", group: "PAGES" },

  { key: "design.manage", name: "Manage Design", group: "DESIGN" },

  { key: "settings.manage", name: "Manage Settings", group: "SETTINGS" },

  { key: "analytics.view", name: "View Analytics", group: "ANALYTICS" },

  { key: "audit.view", name: "View Audit Logs", group: "AUDIT" },
];

// ============================================
// MAIN SEED FUNCTION
// ============================================

async function main() {
  console.log("Starting database seed...");

  // Hash admin password using Argon2id
  const passwordHash = await argon2.hash(adminPassword, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  await prisma.$transaction(async (tx) => {
    // ----------------------------------------
    // 1. CREATE OR UPDATE SUPER ADMIN ROLE
    // ----------------------------------------

    const role = await tx.role.upsert({
      where: { slug: "super-admin" },
      update: {
        name: "Super Admin",
        description: "Full platform administration access",
        isSystem: true,
      },
      create: {
        name: "Super Admin",
        slug: "super-admin",
        description: "Full platform administration access",
        isSystem: true,
      },
    });

    // ----------------------------------------
    // 2. CREATE OR UPDATE PERMISSIONS
    // ----------------------------------------

    const createdPermissions = await Promise.all(
      permissions.map((permission) =>
        tx.permission.upsert({
          where: { key: permission.key },
          update: {
            name: permission.name,
            group: permission.group,
          },
          create: permission,
        }),
      ),
    );

    // ----------------------------------------
    // 3. ASSIGN PERMISSIONS TO SUPER ADMIN
    // ----------------------------------------

    await tx.rolePermission.createMany({
      data: createdPermissions.map((permission) => ({
        roleId: role.id,
        permissionId: permission.id,
      })),
      skipDuplicates: true,
    });

    // ----------------------------------------
    // 4. CHECK IF ADMIN ALREADY EXISTS
    // ----------------------------------------

    const existingAdmin = await tx.user.findUnique({
      where: { email: adminEmail },
    });

    if (existingAdmin) {
      throw new Error(
        `An account with email ${adminEmail} already exists. Seed cancelled.`,
      );
    }

    // ----------------------------------------
    // 5. CREATE INITIAL SUPER ADMIN USER
    // ----------------------------------------

    const user = await tx.user.create({
      data: {
        name: adminName,
        email: adminEmail,
        passwordHash,
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
      },
    });

    // ----------------------------------------
    // 6. ASSIGN SUPER ADMIN ROLE TO USER
    // ----------------------------------------

    await tx.userRole.upsert({
      where: {
        userId_roleId: {
          userId: user.id,
          roleId: role.id,
        },
      },
      update: {},
      create: {
        userId: user.id,
        roleId: role.id,
      },
    });

    console.log("Initial Super Admin created successfully.");
    console.log(`Admin email: ${user.email}`);
    console.log(`Permissions assigned: ${createdPermissions.length}`);
  });
}

// ============================================
// EXECUTION
// ============================================

main()
  .catch((error) => {
    console.error("Database seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
