
import {
  findAllPermissions,
  countPermissions,
  findPermissionById,
  findRolePermissions,
  assignPermissionsToRole,
  removePermissionsFromRole,
} from "./permission.repository.js";

import { AppError } from "../../utils/app-error.js";
import { prisma } from "../../config/database.js";

// Get all permissions
export const getAllPermissions = async (
  page: number,
  limit: number,
  search?: string,
  group?: string,
) => {
  const skip = (page - 1) * limit;

  const [permissions, total] = await Promise.all([
    findAllPermissions(skip, limit, search, group),
    countPermissions(search, group),
  ]);

  return {
    permissions,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

// Get permission by ID
export const getPermissionById = async (id: string) => {
  const permission = await findPermissionById(id);

  if (!permission) {
    throw new AppError("Permission not found", 404);
  }

  return {
    ...permission,
    roles: permission.roles.map((item) => item.role),
  };
};

// Get permissions assigned to a role
export const getPermissionsByRole = async (roleId: string) => {
  const role = await prisma.role.findUnique({
    where: { id: roleId },
    select: { id: true, name: true, slug: true },
  });

  if (!role) {
    throw new AppError("Role not found", 404);
  }

  const permissions = await findRolePermissions(roleId);

  return {
    role,
    permissions,
  };
};

// Assign permissions to a role
export const assignRolePermissions = async (
  roleId: string,
  permissionIds: string[],
) => {
  const role = await prisma.role.findUnique({
    where: { id: roleId },
    select: { id: true, name: true, slug: true, isSystem: true },
  });

  if (!role) {
    throw new AppError("Role not found", 404);
  }

  if (role.isSystem) {
    throw new AppError("System role permissions cannot be modified", 403);
  }

  const uniquePermissionIds = [...new Set(permissionIds)];

  const existingPermissions = await prisma.permission.findMany({
    where: {
      id: { in: uniquePermissionIds },
    },
    select: { id: true },
  });

  if (existingPermissions.length !== uniquePermissionIds.length) {
    throw new AppError("One or more permissions do not exist", 400);
  }

  const result = await assignPermissionsToRole(
    roleId,
    uniquePermissionIds,
  );

  return {
    role,
    assignedCount: result.count,
  };
};

// Remove permissions from a role
export const removeRolePermissions = async (
  roleId: string,
  permissionIds: string[],
) => {
  const role = await prisma.role.findUnique({
    where: { id: roleId },
    select: { id: true, name: true, slug: true, isSystem: true },
  });

  if (!role) {
    throw new AppError("Role not found", 404);
  }

  if (role.isSystem) {
    throw new AppError("Permissions cannot be removed from system roles", 403);
  }

  const uniquePermissionIds = [...new Set(permissionIds)];

  const result = await removePermissionsFromRole(
    roleId,
    uniquePermissionIds,
  );

  return {
    role,
    removedCount: result.count,
  };
};
