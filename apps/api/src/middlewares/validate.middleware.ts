import type { Request, Response, NextFunction } from "express";
import { z, type ZodType } from "zod";

const uuidParamSchema = z.uuid("Invalid ID format");

export const positiveQueryInt = (defaultValue: number, max?: number) =>
  z.preprocess(
    (value) => (value === undefined ? String(defaultValue) : value),
    z
      .string({ message: "Must be a valid integer" })
      .regex(/^\d+$/, "Must be a positive integer")
      .transform(Number)
      .pipe(
        max !== undefined
          ? z
              .number()
              .int()
              .min(1, "Must be at least 1")
              .max(max, `Must be at most ${max}`)
          : z.number().int().min(1, "Must be at least 1"),
      ),
  );

export const validate = (schema: ZodType) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });

      return;
    }

    req.body = result.data;

    next();
  };
};

// Store validated query data on res.locals.query because req.query is getter-only in Express 5
export const validateQuery = (schema: ZodType) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.query);

    if (!result.success) {
      res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });

      return;
    }

    res.locals.query = result.data;

    next();
  };
};

export const validateUuidParams = (...paramNames: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const errors: Array<{ field: string; message: string }> = [];

    for (const paramName of paramNames) {
      const result = uuidParamSchema.safeParse(req.params[paramName]);

      if (!result.success) {
        errors.push({
          field: paramName,
          message: result.error.issues[0]?.message ?? "Invalid ID format",
        });
      }
    }

    if (errors.length > 0) {
      res.status(400).json({
        success: false,
        message: "Validation failed",
        errors,
      });

      return;
    }

    next();
  };
};