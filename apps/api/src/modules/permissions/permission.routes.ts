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
import { validate } from "../../middlewares/validate.middleware.js";

import { rolePermissionSchema } from "./permission.validation.js";

const router = Router();

// All permission routes require authentication
router.use(authenticate);

// List all permissions
router.get("/", requirePermission("permission.view"), getPermissionsController);

// Get a single permission
router.get(
  "/:id",
  requirePermission("permission.view"),
  getPermissionByIdController,
);

// Get permissions assigned to a role
router.get(
  "/roles/:roleId",
  requirePermission("permission.view"),
  getRolePermissionsController,
);

// Assign permissions to a role
router.post(
  "/roles/:roleId",
  requirePermission("permission.assign"),
  validate(rolePermissionSchema),
  assignRolePermissionsController,
);

// Remove permissions from a role
router.delete(
  "/roles/:roleId",
  requirePermission("permission.assign"),
  validate(rolePermissionSchema),
  removeRolePermissionsController,
);

export default router;
