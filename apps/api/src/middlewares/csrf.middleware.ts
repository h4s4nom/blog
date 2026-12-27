import type { Request, Response, NextFunction } from "express";

const allowedOrigins = [
  process.env.WEB_URL,
  process.env.ADMIN_URL,
  "http://localhost:3000",
  "http://localhost:3001",
].filter((origin): origin is string => Boolean(origin));

const allowedOriginSet = new Set(
  allowedOrigins.map((origin) => new URL(origin).origin),
);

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

  if (!requestOrigin || !allowedOriginSet.has(requestOrigin)) {
     
    res.status(403).json({
      success: false,
      message: "Request origin is not allowed",
    });
    return;
  }

  next();
};
