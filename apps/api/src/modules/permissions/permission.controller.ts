
import type { Request, Response, NextFunction } from "express";

import {
  getAllPermissions,
  getPermissionById,
  getPermissionsByRole,
  assignRolePermissions,
  removeRolePermissions,
} from "./permission.service.js";

import { AppError } from "../../utils/app-error.js";

// Get all permissions
export const getPermissionsController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const search = req.query.search as string | undefined;
    const group = req.query.group as string | undefined;

    const result = await getAllPermissions(page, limit, search, group);

    res.status(200).json({
      success: true,
      data: result.permissions,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

// Get permission by ID
export const getPermissionByIdController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (!id || Array.isArray(id)) {
      throw new AppError("Invalid permission ID", 400);
    }

    const permission = await getPermissionById(id);

    res.status(200).json({
      success: true,
      data: permission,
    });
  } catch (error) {
    next(error);
  }
};

// Get permissions assigned to a role
export const getRolePermissionsController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const roleId = req.params.roleId;

    if (!roleId || Array.isArray(roleId)) {
      throw new AppError("Invalid role ID", 400);
    }

    const result = await getPermissionsByRole(roleId);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// Assign permissions to a role
export const assignRolePermissionsController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const roleId = req.params.roleId;

    if (!roleId || Array.isArray(roleId)) {
      throw new AppError("Invalid role ID", 400);
    }

    const result = await assignRolePermissions(
      roleId,
      req.body.permissionIds,
    );

    res.status(200).json({
      success: true,
      message: "Permissions assigned successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// Remove permissions from a role
export const removeRolePermissionsController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const roleId = req.params.roleId;

    if (!roleId || Array.isArray(roleId)) {
      throw new AppError("Invalid role ID", 400);
    }

    const result = await removeRolePermissions(
      roleId,
      req.body.permissionIds,
    );

    res.status(200).json({
      success: true,
      message: "Permissions removed successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
