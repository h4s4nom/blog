import type { Request, Response, NextFunction } from "express";
import { getAuthenticatedUser } from "./auth.service.js";

const SESSION_COOKIE_NAME = "bp_session";

export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const cookieHeader = req.headers.cookie;

    if (!cookieHeader) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const cookie = cookieHeader
      .split(";")
      .map((item) => item.trim())
      .find((item) => item.startsWith(`${SESSION_COOKIE_NAME}=`));

    if (!cookie) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    let token: string;

    try {
      token = decodeURIComponent(
        cookie.substring(SESSION_COOKIE_NAME.length + 1),
      );
    } catch {
      res.status(401).json({
        success: false,
        message: "Invalid session token",
      });
      return;
    }

    const user = await getAuthenticatedUser(token);

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Invalid or expired session",
      });
      return;
    }

    res.locals.user = user;

    next();
  } catch (error) {
    next(error);
  }
};