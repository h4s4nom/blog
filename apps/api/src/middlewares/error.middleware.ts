import type { Request, Response, NextFunction } from "express";
import { Prisma } from "@prisma/client";
import { AppError } from "../utils/app-error.js";

const isMalformedJsonError = (error: unknown): boolean => {
  return (
    error instanceof SyntaxError &&
    "status" in error &&
    (error as { status?: unknown }).status === 400 &&
    "body" in error
  );
};

const isPayloadTooLargeError = (error: unknown): boolean => {
  if (!error || typeof error !== "object") {
    return false;
  }

  const record = error as { type?: unknown; status?: unknown };
  return record.type === "entity.too.large" || record.status === 413;
};

export const errorMiddleware = (
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
    return;
  }

  if (isMalformedJsonError(error)) {
    res.status(400).json({
      success: false,
      message: "Invalid JSON request body",
    });
    return;
  }

  if (isPayloadTooLargeError(error)) {
    res.status(413).json({
      success: false,
      message: "Request payload is too large",
    });
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case "P2002":
        res.status(409).json({
          success: false,
          message: "A record with that unique value already exists",
        });
        return;
      case "P2003":
        res.status(409).json({
          success: false,
          message: "Operation failed due to related records",
        });
        return;
      case "P2025":
        res.status(404).json({
          success: false,
          message: "Requested resource not found",
        });
        return;
      case "P2023":
        res.status(400).json({
          success: false,
          message: "Invalid data format",
        });
        return;
      default:
        break;
    }
  }

  // PrismaClientValidationError often indicates a server-side query bug; log and return 500.
  console.error("Unexpected API error:", error);

  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
};