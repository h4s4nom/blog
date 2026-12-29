
import { Router } from "express";
import { authenticate } from "../auth/auth.middleware.js";
import { requirePermission } from "../auth/authorization.middleware.js";
import {
  validate,
  validateQuery,
  validateUuidParams,
} from "../../middlewares/validate.middleware.js";
import {
  getMediaList,
  getMediaDetails,
  updateMediaDetails,
} from "./media.controller.js";
import {
  mediaQuerySchema,
  updateMediaSchema,
} from "./media.validation.js";

const router = Router();

// All media routes require authentication and media.manage permission.
router.use(authenticate, requirePermission("media.manage"));

router.get(
  "/",
  validateQuery(mediaQuerySchema),
  getMediaList,
);

router.get(
  "/:id",
  validateUuidParams("id"),
  getMediaDetails,
);

router.patch(
  "/:id",
  validateUuidParams("id"),
  validate(updateMediaSchema),
  updateMediaDetails,
);

export default router;
