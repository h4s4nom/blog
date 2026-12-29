
import { Router } from "express";

import {
  getRolesController,
  getRoleByIdController,
  createRoleController,
  updateRoleController,
  deleteRoleController,
} from "./role.controller.js";

import { authenticate } from "../auth/auth.middleware.js";
import { requirePermission } from "../auth/authorization.middleware.js";
import {
  validate,
  validateQuery,
  validateUuidParams,
} from "../../middlewares/validate.middleware.js";

import {
  roleQuerySchema,
  createRoleSchema,
  updateRoleSchema,
} from "./role.validation.js";

const router = Router();

// All role routes require authentication
router.use(authenticate);

// Create role
router.post(
  "/",
  requirePermission("role.create"),
  validate(createRoleSchema),
  createRoleController,
);

// Get all roles
router.get(
  "/",
  requirePermission("role.view"),
  validateQuery(roleQuerySchema),
  getRolesController,
);

// Update role
router.patch(
  "/:id",
  requirePermission("role.update"),
  validateUuidParams("id"),
  validate(updateRoleSchema),
  updateRoleController,
);

// Delete role
router.delete(
  "/:id",
  requirePermission("role.delete"),
  validateUuidParams("id"),
  deleteRoleController,
);

// Get role by ID
router.get(
  "/:id",
  requirePermission("role.view"),
  validateUuidParams("id"),
  getRoleByIdController,
);

export default router;
