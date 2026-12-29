import { z } from "zod";
import { positiveQueryInt } from "../../middlewares/validate.middleware.js";
import {
  booleanQuerySchema,
  httpUrlSchema,
  parentIdFilterSchema,
  slugSchema,
} from "../../utils/content-validation.js";

export const categoryQuerySchema = z.object({
  page: positiveQueryInt(1),
  limit: positiveQueryInt(20, 100),
  search: z.string().trim().optional(),
  isActive: booleanQuerySchema,
  parentId: parentIdFilterSchema,
});

export const publicCategoryQuerySchema = z.object({
  page: positiveQueryInt(1),
  limit: positiveQueryInt(20, 100),
  search: z.string().trim().optional(),
  parentId: parentIdFilterSchema,
});

export const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Category name is required")
    .max(120, "Category name cannot exceed 120 characters"),
  slug: slugSchema(150).optional(),
  description: z
    .string()
    .trim()
    .max(500, "Description cannot exceed 500 characters")
    .nullable()
    .optional(),
  parentId: z.uuid("Invalid parent category ID").nullable().optional(),
  isActive: z.boolean().optional(),
  position: z
    .number()
    .int("Position must be an integer")
    .min(0, "Position must be greater than or equal to 0")
    .optional(),
  seoTitle: z
    .string()
    .trim()
    .max(255, "SEO title cannot exceed 255 characters")
    .nullable()
    .optional(),
  seoDescription: z
    .string()
    .trim()
    .max(320, "SEO description cannot exceed 320 characters")
    .nullable()
    .optional(),
  canonicalUrl: httpUrlSchema.nullable().optional(),
  noIndex: z.boolean().optional(),
  noFollow: z.boolean().optional(),
  ogImageUrl: httpUrlSchema.nullable().optional(),
});

export const updateCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Category name is required")
      .max(120, "Category name cannot exceed 120 characters")
      .optional(),
    slug: slugSchema(150).optional(),
    description: z
      .string()
      .trim()
      .max(500, "Description cannot exceed 500 characters")
      .nullable()
      .optional(),
    parentId: z.uuid("Invalid parent category ID").nullable().optional(),
    isActive: z.boolean().optional(),
    position: z
      .number()
      .int("Position must be an integer")
      .min(0, "Position must be greater than or equal to 0")
      .optional(),
    seoTitle: z
      .string()
      .trim()
      .max(255, "SEO title cannot exceed 255 characters")
      .nullable()
      .optional(),
    seoDescription: z
      .string()
      .trim()
      .max(320, "SEO description cannot exceed 320 characters")
      .nullable()
      .optional(),
    canonicalUrl: httpUrlSchema.nullable().optional(),
    noIndex: z.boolean().optional(),
    noFollow: z.boolean().optional(),
    ogImageUrl: httpUrlSchema.nullable().optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field must be provided",
  });

export type CategoryQueryInput = z.infer<typeof categoryQuerySchema>;
export type PublicCategoryQueryInput = z.infer<
  typeof publicCategoryQuerySchema
>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
