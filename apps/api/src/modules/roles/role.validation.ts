
import { z } from "zod";
import { positiveQueryInt } from "../../middlewares/validate.middleware.js";

// Validate role listing query
export const roleQuerySchema = z.object({
  page: positiveQueryInt(1),
  limit: positiveQueryInt(20, 100),
  search: z.string().trim().optional(),
});

// Create role validation
export const createRoleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Role name must be at least 2 characters")
    .max(100, "Role name cannot exceed 100 characters"),

  slug: z
    .string()
    .trim()
    .min(2, "Role slug must be at least 2 characters")
    .max(100, "Role slug cannot exceed 100 characters")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Role slug must contain only lowercase letters, numbers, and hyphens",
    ),

  description: z
    .string()
    .trim()
    .max(500, "Description cannot exceed 500 characters")
    .optional(),
});

// Update role validation
export const updateRoleSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Role name must be at least 2 characters")
      .max(100, "Role name cannot exceed 100 characters")
      .optional(),

    slug: z
      .string()
      .trim()
      .min(2, "Role slug must be at least 2 characters")
      .max(100, "Role slug cannot exceed 100 characters")
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Role slug must contain only lowercase letters, numbers, and hyphens",
      )
      .optional(),

    description: z
      .string()
      .trim()
      .max(500, "Description cannot exceed 500 characters")
      .nullable()
      .optional(),
  })
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    {
      message: "At least one field must be provided",
    },
  );
