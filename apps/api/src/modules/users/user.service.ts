import {
  findAllUsers,
  countUsers,
  findUserById,
  findUserByEmail,
  findRolesByIds,
  createUser as createUserRepository,
  updateUser as updateUserRepository,
  deleteUser as deleteUserRepository,
} from "./user.repository.js";

import { hashPassword } from "../../utils/password.js";
import { AppError } from "../../utils/app-error.js";
import type { Prisma } from "@prisma/client";

const SUPER_ADMIN_ROLE_SLUG = "super-admin";

// Get users with pagination and filters
export const getAllUsers = async (
  page = 1,
  limit = 10,
  search = "",
  status?: string,
) => {
  const where: Prisma.UserWhereInput = {
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(status ? { status: status as Prisma.UserWhereInput["status"] } : {}),
  };

  const skip = (page - 1) * limit;

  const [users, totalUsers] = await Promise.all([
    findAllUsers(where, skip, limit),
    countUsers(where),
  ]);

  return {
    users,
    pagination: {
      page,
      limit,
      totalUsers,
      totalPages: Math.ceil(totalUsers / limit),
    },
  };
};

// Get a user by ID

export const getUserById = async (id: string) => {
  const user = await findUserById(id);

  if (!user) {
    return null;
  }

  const roles = user.roles.map(({ role }) => ({
    id: role.id,
    name: role.name,
    slug: role.slug,
  }));

  const permissions = [
    ...new Set(
      user.roles.flatMap(({ role }) =>
        role.permissions.map(({ permission }) => permission.key),
      ),
    ),
  ];

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    roles,
    permissions,
  };
};

// Get a user by email
export const getUserByEmail = async (email: string) => {
  return findUserByEmail(email);
};

// Create a new user
export const createUser = async (
  data: {
    name: string;
    email: string;
    password: string;
    roleIds: string[];
  },
  requesterPermissions: string[] = [],
  requesterRoleSlugs: string[] = [],
) => {
  if (!requesterPermissions.includes("user.manage_roles")) {
    throw new AppError("You do not have permission to assign roles", 403);
  }

  const requesterIsSuperAdmin = requesterRoleSlugs.includes(
    SUPER_ADMIN_ROLE_SLUG,
  );
  const name = data.name.trim();
  const email = data.email.trim().toLowerCase();

  // Remove duplicate role IDs
  const roleIds = [...new Set(data.roleIds)];

  // Validate requested roles
  const roles = await findRolesByIds(roleIds);

  if (roles.length !== roleIds.length) {
    throw new AppError("One or more role IDs are invalid", 400);
  }

  // Only a Super Admin may assign the super-admin role
  if (
    !requesterIsSuperAdmin &&
    roles.some((role) => role.slug === SUPER_ADMIN_ROLE_SLUG)
  ) {
    throw new AppError(
      "Only a Super Admin can assign the Super Admin role",
      403,
    );
  }

  // Check for duplicate email
  const existingUser = await findUserByEmail(email);

  if (existingUser) {
    throw new AppError("Email already exists", 409);
  }

  // Hash password using Argon2id
  const passwordHash = await hashPassword(data.password);

  // Create user
  const user = await createUserRepository({
    name,
    email,
    passwordHash,
    roleIds,
  });

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    roles: user.roles.map(({ role }) => ({
      id: role.id,
      name: role.name,
      slug: role.slug,
    })),
  };
};

// Update user
export const updateUser = async (
  id: string,
  data: {
    name?: string;
    email?: string;
    status?: "PENDING" | "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
    roleIds?: string[];
  },
  requesterId: string,
  requesterPermissions: string[] = [],
  requesterRoleSlugs: string[] = [],
) => {
  // Check whether the user exists
  const existingUser = await findUserById(id);

  if (!existingUser) {
    throw new AppError("User not found", 404);
  }

  const requesterIsSuperAdmin = requesterRoleSlugs.includes(
    SUPER_ADMIN_ROLE_SLUG,
  );
  const targetIsSuperAdmin = existingUser.roles.some(
    ({ role }) => role.slug === SUPER_ADMIN_ROLE_SLUG,
  );

  // Only a Super Admin may modify an existing Super Admin account
  if (targetIsSuperAdmin && !requesterIsSuperAdmin) {
    throw new AppError(
      "Only a Super Admin can modify a Super Admin account",
      403,
    );
  }

  // Prevent self-status changes via PATCH
  if (
    id === requesterId &&
    data.status !== undefined &&
    data.status !== existingUser.status
  ) {
    throw new AppError("You cannot change your own account status", 400);
  }

  // Prepare update data
  const updateData: {
    name?: string;
    email?: string;
    status?: "PENDING" | "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
    roleIds?: string[];
  } = {};

  if (data.name !== undefined) {
    updateData.name = data.name.trim();
  }

  if (data.email !== undefined) {
    const email = data.email.trim().toLowerCase();

    // Check whether another user already uses this email
    const userWithEmail = await findUserByEmail(email);

    if (userWithEmail && userWithEmail.id !== id) {
      throw new AppError("Email already exists", 409);
    }

    updateData.email = email;
  }

  if (data.status !== undefined) {
    updateData.status = data.status;
  }

  let removesSuperAdminRole = false;

  if (data.roleIds !== undefined) {
    const roleIds = [...new Set(data.roleIds)];
    const existingRoleIds = existingUser.roles.map(({ role }) => role.id).sort();
    const nextRoleIds = [...roleIds].sort();
    const rolesChanged =
      existingRoleIds.length !== nextRoleIds.length ||
      existingRoleIds.some((roleId, index) => roleId !== nextRoleIds[index]);

    if (rolesChanged && !requesterPermissions.includes("user.manage_roles")) {
      throw new AppError("You do not have permission to manage user roles", 403);
    }

    if (rolesChanged) {
      // Validate role IDs
      const roles = await findRolesByIds(roleIds);

      if (roles.length !== roleIds.length) {
        throw new AppError("One or more role IDs are invalid", 400);
      }

      const nextHasSuperAdmin = roles.some(
        (role) => role.slug === SUPER_ADMIN_ROLE_SLUG,
      );

      // Only a Super Admin may assign the super-admin role
      if (nextHasSuperAdmin && !requesterIsSuperAdmin) {
        throw new AppError(
          "Only a Super Admin can assign the Super Admin role",
          403,
        );
      }

      removesSuperAdminRole = !nextHasSuperAdmin;
      updateData.roleIds = roleIds;
    }
  }

  const isCurrentlyActiveSuperAdmin =
    existingUser.status === "ACTIVE" && targetIsSuperAdmin;
  const deactivatesUser =
    data.status !== undefined && data.status !== "ACTIVE";
  const protectLastSuperAdminRoleSlug =
    isCurrentlyActiveSuperAdmin && (deactivatesUser || removesSuperAdminRole)
      ? SUPER_ADMIN_ROLE_SLUG
      : undefined;

  // Update user in database
  const user = await updateUserRepository(id, updateData, {
    protectLastSuperAdminRoleSlug,
  });

  // Return safe user data
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    roles: user.roles.map(({ role }) => ({
      id: role.id,
      name: role.name,
      slug: role.slug,
    })),
  };
};

export const deleteUser = async (
  id: string,
  requesterId: string,
  requesterRoleSlugs: string[] = [],
) => {
  // Prevent self-deactivation
  if (id === requesterId) {
    throw new AppError("You cannot deactivate your own account", 400);
  }

  // Check whether user exists
  const existingUser = await findUserById(id);

  if (!existingUser) {
    throw new AppError("User not found", 404);
  }

  const requesterIsSuperAdmin = requesterRoleSlugs.includes(
    SUPER_ADMIN_ROLE_SLUG,
  );
  const targetIsSuperAdmin = existingUser.roles.some(
    ({ role }) => role.slug === SUPER_ADMIN_ROLE_SLUG,
  );

  // Only a Super Admin may deactivate an existing Super Admin account
  if (targetIsSuperAdmin && !requesterIsSuperAdmin) {
    throw new AppError(
      "Only a Super Admin can deactivate a Super Admin account",
      403,
    );
  }

  // Prevent repeated deactivation
  if (existingUser.status === "DEACTIVATED") {
    throw new AppError("User is already deactivated", 400);
  }

  const isCurrentlyActiveSuperAdmin =
    existingUser.status === "ACTIVE" && targetIsSuperAdmin;

  const result = await deleteUserRepository(id, {
    protectLastSuperAdminRoleSlug: isCurrentlyActiveSuperAdmin
      ? SUPER_ADMIN_ROLE_SLUG
      : undefined,
  });

  return {
    id: result.user.id,
    name: result.user.name,
    email: result.user.email,
    status: result.user.status,
    updatedAt: result.user.updatedAt,
    revokedSessionsCount: result.revokedSessionsCount,
  };
};
