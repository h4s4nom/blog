import { prisma } from "../../config/database.js";

// Get all permissions with pagination, search, and group filter
export const findAllPermissions = (
  skip: number,
  take: number,
  search?: string,
  group?: string,
) => {
  return prisma.permission.findMany({
    where: {
      ...(group ? { group } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { key: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    skip,
    take,
    orderBy: [{ group: "asc" }, { name: "asc" }],
    select: {
      id: true,
      key: true,
      name: true,
      description: true,
      group: true,
      createdAt: true,
      _count: {
        select: {
          roles: true,
        },
      },
    },
  });
};

// Count permissions with the same filters
export const countPermissions = (search?: string, group?: string) => {
  return prisma.permission.count({
    where: {
      ...(group ? { group } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { key: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
  });
};

// Get a permission by ID
export const findPermissionById = (id: string) => {
  return prisma.permission.findUnique({
    where: { id },
    select: {
      id: true,
      key: true,
      name: true,
      description: true,
      group: true,
      createdAt: true,
      roles: {
        select: {
          assignedAt: true,
          role: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      },
    },
  });
};

// Find a permission by its unique key
export const findPermissionByKey = (key: string) => {
  return prisma.permission.findUnique({
    where: { key },
  });
};

// Create a permission
export const createPermission = (data: {
  key: string;
  name: string;
  description?: string;
  group: string;
}) => {
  return prisma.permission.create({
    data,
    select: {
      id: true,
      key: true,
      name: true,
      description: true,
      group: true,
      createdAt: true,
    },
  });
};

// Update a permission
export const updatePermission = (
  id: string,
  data: {
    key?: string;
    name?: string;
    description?: string | null;
    group?: string;
  },
) => {
  return prisma.permission.update({
    where: { id },
    data,
    select: {
      id: true,
      key: true,
      name: true,
      description: true,
      group: true,
      createdAt: true,
    },
  });
};

// Delete a permission
export const deletePermission = (id: string) => {
  return prisma.permission.delete({
    where: { id },
    select: {
      id: true,
      key: true,
      name: true,
    },
  });
};

// Find roles by IDs
export const findRolesByIds = (roleIds: string[]) => {
  return prisma.role.findMany({
    where: {
      id: { in: roleIds },
    },
    select: {
      id: true,
      name: true,
      slug: true,
    },
  });
};

// Find permissions by IDs
export const findPermissionsByIds = (permissionIds: string[]) => {
  return prisma.permission.findMany({
    where: {
      id: { in: permissionIds },
    },
    select: {
      id: true,
      key: true,
      name: true,
    },
  });
};

// Assign permissions to a role
export const assignPermissionsToRole = (
  roleId: string,
  permissionIds: string[],
) => {
  return prisma.rolePermission.createMany({
    data: permissionIds.map((permissionId) => ({
      roleId,
      permissionId,
    })),
    skipDuplicates: true,
  });
};

// Remove permissions from a role
export const removePermissionsFromRole = (
  roleId: string,
  permissionIds: string[],
) => {
  return prisma.rolePermission.deleteMany({
    where: {
      roleId,
      permissionId: {
        in: permissionIds,
      },
    },
  });
};

// Get permissions assigned to a role
export const findRolePermissions = (roleId: string) => {
  return prisma.rolePermission.findMany({
    where: { roleId },
    select: {
      permissionId: true,
      assignedAt: true,
      permission: {
        select: {
          id: true,
          key: true,
          name: true,
          group: true,
        },
      },
    },
    orderBy: {
      permission: {
        group: "asc",
      },
    },
  });
};
