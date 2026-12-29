import { Router } from "express";

import {
  getPermissionsController,
  getPermissionByIdController,
  getRolePermissionsController,
  assignRolePermissionsController,
  removeRolePermissionsController,
} from "./permission.controller.js";

import { authenticate } from "../auth/auth.middleware.js";
import { requirePermission } from "../auth/authorization.middleware.js";
import {
  validate,
  validateQuery,
  validateUuidParams,
} from "../../middlewares/validate.middleware.js";

import {
  permissionQuerySchema,
  rolePermissionSchema,
} from "./permission.validation.js";

const router = Router();

// All permission routes require authentication
router.use(authenticate);

// List all permissions
router.get(
  "/",
  requirePermission("permission.view"),
  validateQuery(permissionQuerySchema),
  getPermissionsController,
);

// Get a single permission
router.get(
  "/:id",
  requirePermission("permission.view"),
  validateUuidParams("id"),
  getPermissionByIdController,
);

// Get permissions assigned to a role
router.get(
  "/roles/:roleId",
  requirePermission("permission.view"),
  validateUuidParams("roleId"),
  getRolePermissionsController,
);

// Assign permissions to a role
router.post(
  "/roles/:roleId",
  requirePermission("permission.manage"),
  validateUuidParams("roleId"),
  validate(rolePermissionSchema),
  assignRolePermissionsController,
);

// Remove permissions from a role
router.delete(
  "/roles/:roleId",
  requirePermission("permission.manage"),
  validateUuidParams("roleId"),
  validate(rolePermissionSchema),
  removeRolePermissionsController,
);

export default router;
