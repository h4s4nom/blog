import type { Request, Response, NextFunction } from "express";
import {
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
} from "./user.service.js";
import { AppError } from "../../utils/app-error.js";

// Safely extract role slugs from the authenticated user (fail-closed)
const getRequesterRoleSlugs = (user: unknown): string[] => {
  if (!user || typeof user !== "object" || !("roles" in user)) {
    return [];
  }

  const roles = (user as { roles?: unknown }).roles;

  if (!Array.isArray(roles)) {
    return [];
  }

  return roles
    .map((item) =>
      item &&
      typeof item === "object" &&
      "role" in item &&
      item.role &&
      typeof item.role === "object" &&
      "slug" in item.role &&
      typeof item.role.slug === "string"
        ? item.role.slug
        : null,
    )
    .filter((slug): slug is string => slug !== null);
};

// GET /api/v1/users
export const getUsersController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 10);
    const search = String(req.query.search ?? "").trim();
    const status = req.query.status
      ? String(req.query.status).toUpperCase()
      : undefined;

    // Validate pagination
    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100
    ) {
      res.status(400).json({
        success: false,
        message:
          "Invalid pagination parameters. Page must be at least 1 and limit must be between 1 and 100.",
      });
      return;
    }

    // Validate user status
    const validStatuses = ["PENDING", "ACTIVE", "SUSPENDED", "DEACTIVATED"];

    if (status && !validStatuses.includes(status)) {
      res.status(400).json({
        success: false,
        message: "Invalid user status.",
      });
      return;
    }

    const result = await getAllUsers(page, limit, search, status);

    res.status(200).json({
      success: true,
      data: result.users,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/users/:id
export const getUserByIdController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = req.params.id;

    if (typeof userId !== "string") {
      res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
      return;
    }

    const user = await getUserById(userId);

    if (!user) {
      res.status(404).json({
        success: false,
        message: "User not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/users
export const createUserController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const requester = res.locals.user;

    if (!requester) {
      throw new AppError("Authentication required", 401);
    }

    const requesterPermissions: string[] = Array.isArray(res.locals.permissions)
      ? res.locals.permissions
      : [];
    const requesterRoleSlugs = getRequesterRoleSlugs(requester);

    const user = await createUser(
      req.body,
      requesterPermissions,
      requesterRoleSlugs,
    );

    res.status(201).json({
      success: true,
      message: "User created successfully",
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// Update user
export const updateUserController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid user ID", 400);
    }

    const requester = res.locals.user;

    if (!requester) {
      throw new AppError("Authentication required", 401);
    }

    const requesterPermissions: string[] = Array.isArray(res.locals.permissions)
      ? res.locals.permissions
      : [];
    const requesterRoleSlugs = getRequesterRoleSlugs(requester);

    const user = await updateUser(
      id,
      req.body,
      requester.id,
      requesterPermissions,
      requesterRoleSlugs,
    );

    res.status(200).json({
      success: true,
      message: "User updated successfully",
      data: user,
    });
  } catch (error) {
    next(error);
  }
};
// Delete user (Soft Delete)
export const deleteUserController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid user ID", 400);
    }

    const requester = res.locals.user;

    if (!requester) {
      throw new AppError("Authentication required", 401);
    }

    const requesterRoleSlugs = getRequesterRoleSlugs(requester);

    const user = await deleteUser(id, requester.id, requesterRoleSlugs);

    res.status(200).json({
      success: true,
      message: "User deactivated successfully",
      data: user,
    });
  } catch (error) {
    next(error);
  }
};