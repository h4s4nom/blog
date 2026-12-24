import { Router } from "express";
import {
  loginController,
  logoutController,
  meController,
} from "./auth.controller.js";
import { loginRateLimit } from "./auth.rate-limit.js";
import { loginSchema } from "./auth.validation.js";
import { validate } from "../../middlewares/validate.middleware.js";

const router = Router();

router.post(
  "/login",
  loginRateLimit,
  validate(loginSchema),
  loginController,
);

router.post("/logout", logoutController);
router.get("/me", meController);

export default router;