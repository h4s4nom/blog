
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
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim()
        : undefined;

    if (!Number.isInteger(page) || page < 1) {
      throw new AppError("Invalid page number", 400);
    }

    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new AppError("Limit must be between 1 and 100", 400);
    }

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
