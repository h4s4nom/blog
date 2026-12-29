import { Router } from "express";
import { authenticate } from "../auth/auth.middleware.js";
import { requirePermission } from "../auth/authorization.middleware.js";
import {
  validate,
  validateQuery,
  validateUuidParams,
} from "../../middlewares/validate.middleware.js";
import {
  createTagController,
  deleteTagController,
  getPublicTagBySlugController,
  getPublicTagsController,
  getTagByIdController,
  getTagsController,
  updateTagController,
} from "./tag.controller.js";
import {
  createTagSchema,
  tagQuerySchema, 
  updateTagSchema,
} from "./tag.validation.js";

const router = Router();

// Public routes must be declared before authenticate middleware and /:id
router.get("/public", validateQuery(tagQuerySchema), getPublicTagsController);

router.get("/public/:slug", getPublicTagBySlugController);

// Admin routes require authentication and tag.manage permission
router.use(authenticate, requirePermission("tag.manage"));

router.post("/", validate(createTagSchema), createTagController);

router.get("/", validateQuery(tagQuerySchema), getTagsController);

router.get("/:id", validateUuidParams("id"), getTagByIdController);

router.patch(
  "/:id",
  validateUuidParams("id"),
  validate(updateTagSchema),
  updateTagController,
);

router.delete("/:id", validateUuidParams("id"), deleteTagController);

export default router;
