import { Router } from "express";
import { authenticate } from "../auth/auth.middleware.js";
import { requirePermission } from "../auth/authorization.middleware.js";
import {
  validate,
  validateQuery,
  validateUuidParams,
} from "../../middlewares/validate.middleware.js";
import {
  createAuthorController,
  getAuthorByIdController,
  getAuthorsController,
  getPublicAuthorArticlesController,
  getPublicAuthorBySlugController,
  getPublicAuthorsController,
  updateAuthorController,
  updateAuthorStatusController,
} from "./author.controller.js";
import {
  authorQuerySchema,
  createAuthorSchema,
  publicAuthorArticlesQuerySchema,
  publicAuthorQuerySchema,
  updateAuthorSchema,
  updateAuthorStatusSchema,
} from "./author.validation.js";

const router = Router();

// Public routes must be declared before authenticate middleware and /:id
router.get(
  "/public",
  validateQuery(publicAuthorQuerySchema),
  getPublicAuthorsController,
);

router.get("/public/:slug", getPublicAuthorBySlugController);

router.get(
  "/public/:slug/articles",
  validateQuery(publicAuthorArticlesQuerySchema),
  getPublicAuthorArticlesController,
);

// Admin routes require authentication and author.manage permission
router.use(authenticate, requirePermission("author.manage"));

router.post("/", validate(createAuthorSchema), createAuthorController);

router.get("/", validateQuery(authorQuerySchema), getAuthorsController);

router.get("/:id", validateUuidParams("id"), getAuthorByIdController);

router.patch(
  "/:id",
  validateUuidParams("id"),
  validate(updateAuthorSchema),
  updateAuthorController,
);

router.patch(
  "/:id/status",
  validateUuidParams("id"),
  validate(updateAuthorStatusSchema),
  updateAuthorStatusController,
);

export default router;
