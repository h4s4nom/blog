
import {
  findAllRoles,
  countRoles,
  findRoleById,
  findRoleByName,
  findRoleBySlug,
  createRole as createRoleRepository,
  updateRole as updateRoleRepository,
  deleteRole as deleteRoleRepository,
} from "./role.repository.js";

import { AppError } from "../../utils/app-error.js";

// Get all roles
export const getAllRoles = async (
  page: number,
  limit: number,
  search?: string,
) => {
  const skip = (page - 1) * limit;

  const [roles, totalRoles] = await Promise.all([
    findAllRoles(skip, limit, search),
    countRoles(search),
  ]);

  return {
    roles,
    pagination: {
      page,
      limit,
      totalRoles,
      totalPages: Math.ceil(totalRoles / limit),
    },
  };
};

// Get role by ID
export const getRoleById = async (id: string) => {
  const role = await findRoleById(id);

  if (!role) {
    throw new AppError("Role not found", 404);
  }

  return role;
};

// Create role
export const createRole = async (data: {
  name: string;
  slug: string;
  description?: string;
}) => {
  const name = data.name.trim();
  const slug = data.slug.trim().toLowerCase();

  const existingName = await findRoleByName(name);

  if (existingName) {
    throw new AppError("Role name already exists", 409);
  }

  const existingSlug = await findRoleBySlug(slug);

  if (existingSlug) {
    throw new AppError("Role slug already exists", 409);
  }

  return createRoleRepository({
    name,
    slug,
    description: data.description?.trim(),
  });
};

// Update role
export const updateRole = async (
  id: string,
  data: {
    name?: string;
    slug?: string;
    description?: string | null;
  },
) => {
  const existingRole = await findRoleById(id);

  if (!existingRole) {
    throw new AppError("Role not found", 404);
  }

  if (existingRole.isSystem) {
    throw new AppError("System roles cannot be modified", 403);
  }

  const updateData: {
    name?: string;
    slug?: string;
    description?: string | null;
  } = {};

  if (data.name !== undefined) {
    const name = data.name.trim();
    const roleWithName = await findRoleByName(name);

    if (roleWithName && roleWithName.id !== id) {
      throw new AppError("Role name already exists", 409);
    }

    updateData.name = name;
  }

  if (data.slug !== undefined) {
    const slug = data.slug.trim().toLowerCase();
    const roleWithSlug = await findRoleBySlug(slug);

    if (roleWithSlug && roleWithSlug.id !== id) {
      throw new AppError("Role slug already exists", 409);
    }

    updateData.slug = slug;
  }

  if (data.description !== undefined) {
    updateData.description = data.description?.trim() ?? null;
  }

  return updateRoleRepository(id, updateData);
};

// Delete role
export const deleteRole = async (id: string) => {
  const existingRole = await findRoleById(id);

  if (!existingRole) {
    throw new AppError("Role not found", 404);
  }

  if (existingRole.isSystem) {
    throw new AppError("System roles cannot be deleted", 403);
  }

  if (existingRole.users.length > 0) {
    throw new AppError(
      "Cannot delete a role assigned to users",
      409,
    );
  }

  return deleteRoleRepository(id);
};
