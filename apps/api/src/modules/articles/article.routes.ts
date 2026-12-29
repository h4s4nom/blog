import { Router } from "express";
import { authenticate } from "../auth/auth.middleware.js";
import {
  requireAnyPermission,
  requirePermission,
} from "../auth/authorization.middleware.js";
import {
  validate,
  validateQuery,
  validateUuidParams,
} from "../../middlewares/validate.middleware.js";
import {
  archiveArticleController,
  createArticleController,
  getArticleByIdController,
  getArticleRevisionByIdController,
  getArticleRevisionsController,
  getArticlesController,
  getPublicArticleBySlugController,
  getPublicArticlesController,
  restoreArticleRevisionController,
  transitionArticleStatusController,
  updateArticleController,
} from "./article.controller.js";
import {
  articleQuerySchema,
  createArticleSchema,
  publicArticleQuerySchema,
  restoreRevisionSchema,
  revisionQuerySchema,
  transitionArticleStatusSchema,
  updateArticleSchema,
} from "./article.validation.js";

const router = Router();

// Public routes must be declared before authenticate middleware and /:id
router.get(
  "/public",
  validateQuery(publicArticleQuerySchema),
  getPublicArticlesController,
);

router.get("/public/:slug", getPublicArticleBySlugController);

// Admin routes require authentication
router.use(authenticate);

router.post(
  "/",
  requirePermission("article.create"),
  validate(createArticleSchema),
  createArticleController,
);

router.get(
  "/",
  requirePermission("article.view"),
  validateQuery(articleQuerySchema),
  getArticlesController,
);

router.get(
  "/:id",
  requirePermission("article.view"),
  validateUuidParams("id"),
  getArticleByIdController,
);

router.patch(
  "/:id",
  requirePermission("article.update"),
  validateUuidParams("id"),
  validate(updateArticleSchema),
  updateArticleController,
);

router.patch(
  "/:id/status",
  requireAnyPermission(["article.update", "article.publish", "article.delete"]),
  validateUuidParams("id"),
  validate(transitionArticleStatusSchema),
  transitionArticleStatusController,
);

router.get(
  "/:id/revisions",
  requirePermission("article.view"),
  validateUuidParams("id"),
  validateQuery(revisionQuerySchema),
  getArticleRevisionsController,
);

router.get(
  "/:id/revisions/:revisionId",
  requirePermission("article.view"),
  validateUuidParams("id", "revisionId"),
  getArticleRevisionByIdController,
);

router.post(
  "/:id/revisions/:revisionId/restore",
  requirePermission("article.update"),
  validateUuidParams("id", "revisionId"),
  validate(restoreRevisionSchema),
  restoreArticleRevisionController,
);

router.delete(
  "/:id",
  requireAnyPermission(["article.delete", "article.publish"]),
  validateUuidParams("id"),
  archiveArticleController,
);

export default router;
