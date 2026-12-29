
import type { Request, Response, NextFunction } from "express";
import { AppError } from "../../utils/app-error.js";

import {
  getAllRoles,
  getRoleById,
  createRole,
  updateRole,
  deleteRole,
} from "./role.service.js";

// Get all roles
export const getRolesController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const query = (res.locals.query ?? {}) as {
      page?: number;
      limit?: number;
      search?: string;
    };
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search || undefined;

    const result = await getAllRoles(page, limit, search);

    res.status(200).json({
      success: true,
      data: result.roles,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

// Get role by ID
export const getRoleByIdController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid role ID", 400);
    }

    const role = await getRoleById(id);

    res.status(200).json({
      success: true,
      data: role,
    });
  } catch (error) {
    next(error);
  }
};

// Create role
export const createRoleController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const role = await createRole(req.body);

    res.status(201).json({
      success: true,
      message: "Role created successfully",
      data: role,
    });
  } catch (error) {
    next(error);
  }
};

// Update role
export const updateRoleController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid role ID", 400);
    }

    const role = await updateRole(id, req.body);

    res.status(200).json({
      success: true,
      message: "Role updated successfully",
      data: role,
    });
  } catch (error) {
    next(error);
  }
};

// Delete role
export const deleteRoleController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid role ID", 400);
    }

    const role = await deleteRole(id);

    res.status(200).json({
      success: true,
      message: "Role deleted successfully",
      data: role,
    });
  } catch (error) {
    next(error);
  }
};
