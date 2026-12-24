import { Router } from "express";
import {
  getUsersController,
  getUserByIdController,
} from "./user.controller.js";
import { authenticate } from "../auth/auth.middleware.js";

const router = Router();

// All routes require authentication
router.use(authenticate);

router.get("/", getUsersController);
router.get("/:id", getUserByIdController);

export default router;
