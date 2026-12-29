
import { Router } from "express";
import {
  getUsersController,
  getUserByIdController,
  createUserController,
  updateUserController,
  deleteUserController,
} from "./user.controller.js";

import { authenticate } from "../auth/auth.middleware.js";
import { requirePermission } from "../auth/authorization.middleware.js";
import {
  validate,
  validateUuidParams,
} from "../../middlewares/validate.middleware.js";
import {
  createUserSchema,
  updateUserSchema,
} from "./user.validation.js";

const router = Router();

// All routes require authentication
router.use(authenticate);

// Create user — requires user.create permission
router.post(
  "/",
  requirePermission("user.create"),
  validate(createUserSchema),
  createUserController,
);

// List users — requires user.view permission
router.get("/", requirePermission("user.view"), getUsersController);

// Update user — requires user.update permission
router.patch(
  "/:id",
  requirePermission("user.update"),
  validateUuidParams("id"),
  validate(updateUserSchema),
  updateUserController,
);

// Delete user (Soft Delete) — requires user.delete permission
router.delete(
  "/:id",
  requirePermission("user.delete"),
  validateUuidParams("id"),
  deleteUserController,
);

// Get individual user — requires user.view permission
router.get(
  "/:id",
  requirePermission("user.view"),
  validateUuidParams("id"),
  getUserByIdController,
);

export default router;
