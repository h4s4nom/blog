import { Router } from "express";
import { authenticate } from "../auth/auth.middleware.js";
import { requirePermission } from "../auth/authorization.middleware.js";
import {
  validate,
  validateQuery,
  validateUuidParams,
} from "../../middlewares/validate.middleware.js";
import {
  createCategoryController,
  deleteCategoryController,
  getCategoriesController,
  getCategoryByIdController,
  getPublicCategoriesController,
  getPublicCategoryBySlugController,
  updateCategoryController,
} from "./category.controller.js";
import {
  categoryQuerySchema,
  createCategorySchema,
  publicCategoryQuerySchema,
  updateCategorySchema,
} from "./category.validation.js";

const router = Router();

// Public routes must be declared before authenticate middleware and /:id
router.get(
  "/public",
  validateQuery(publicCategoryQuerySchema),
  getPublicCategoriesController,
);

router.get("/public/:slug", getPublicCategoryBySlugController);

// Admin routes require authentication and category.manage permission
router.use(authenticate, requirePermission("category.manage"));

router.post("/", validate(createCategorySchema), createCategoryController);

router.get(
  "/",
  validateQuery(categoryQuerySchema),
  getCategoriesController,
);

router.get("/:id", validateUuidParams("id"), getCategoryByIdController);

router.patch(
  "/:id",
  validateUuidParams("id"),
  validate(updateCategorySchema),
  updateCategoryController,
);

router.delete("/:id", validateUuidParams("id"), deleteCategoryController);

export default router;
