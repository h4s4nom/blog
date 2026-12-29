import type { Request, Response, NextFunction } from "express";
import { env } from "../config/env.js";

export const csrfProtection = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  // Only protect state-changing HTTP methods
  const safeMethods = ["GET", "HEAD", "OPTIONS"];

  if (safeMethods.includes(req.method)) {
    next();
    return;
  }

  const origin = req.headers.origin;
  const referer = req.headers.referer;

  let requestOrigin: string | null = null;

  try {
    if (origin) {
      requestOrigin = new URL(origin).origin;
    } else if (referer) {
      requestOrigin = new URL(referer).origin;
    }    
  } catch {
    requestOrigin = null;
  }

  if (!requestOrigin || !env.allowedOrigins.has(requestOrigin)) {
     
    res.status(403).json({
      success: false,
      message: "Request origin is not allowed",
    });
    return;
  }

  next();
};
