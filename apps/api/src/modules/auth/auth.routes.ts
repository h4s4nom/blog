import { Router } from "express";
import {
  loginController,
  logoutController,
  meController,
  permissionsController,
} from "./auth.controller.js";

import { loginRateLimit } from "./auth.rate-limit.js";
import { loginSchema } from "./auth.validation.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "./auth.middleware.js";

const router = Router();

router.post("/login", loginRateLimit, validate(loginSchema), loginController);

router.post("/logout", logoutController);

router.get("/me", meController);

router.get("/permissions", authenticate, permissionsController);

export default router;
