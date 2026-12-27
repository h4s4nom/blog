
import { prisma } from "../../config/database.js";

// Get all roles with pagination and search
export const findAllRoles = (
  skip: number,
  take: number,
  search?: string,
) => {
  return prisma.role.findMany({
    where: search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { slug: { contains: search, mode: "insensitive" } },
          ],
        }
      : undefined,
    skip,
    take,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      isSystem: true,
      createdAt: true,
      updatedAt: true,
      _count: {
        select: {
          users: true,
          permissions: true,
        },
      },
    },
  });
};

// Count roles
export const countRoles = (search?: string) => {
  return prisma.role.count({
    where: search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { slug: { contains: search, mode: "insensitive" } },
          ],
        }
      : undefined,
  });
};

// Find role by ID
export const findRoleById = (id: string) => {
  return prisma.role.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      isSystem: true,
      createdAt: true,
      updatedAt: true,
      users: {
        select: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      },
      permissions: {
        select: {
          permission: {
            select: {
              id: true,
              key: true,
              name: true,
              description: true,
              group: true,
            },
          },
        },
      },
    },
  });
};

// Find role by name
export const findRoleByName = (name: string) => {
  return prisma.role.findUnique({
    where: { name },
  });
};

// Find role by slug
export const findRoleBySlug = (slug: string) => {
  return prisma.role.findUnique({
    where: { slug },
  });
};

// Create role
export const createRole = (data: {
  name: string;
  slug: string;
  description?: string;
}) => {
  return prisma.role.create({
    data,
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      isSystem: true,
      createdAt: true,
      updatedAt: true,
    },
  });
};

// Update role
export const updateRole = (
  id: string,
  data: {
    name?: string;
    slug?: string;
    description?: string | null;
  },
) => {
  return prisma.role.update({
    where: { id },
    data,
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      isSystem: true,
      createdAt: true,
      updatedAt: true,
    },
  });
};

// Delete role
export const deleteRole = (id: string) => {
  return prisma.role.delete({
    where: { id },
    select: {
      id: true,
      name: true,
      slug: true,
    },
  });
};
