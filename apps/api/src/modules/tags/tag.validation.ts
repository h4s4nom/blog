import { z } from "zod";
import { positiveQueryInt } from "../../middlewares/validate.middleware.js";
import {
  httpUrlSchema,
  slugSchema,
} from "../../utils/content-validation.js";

export const tagQuerySchema = z.object({
  page: positiveQueryInt(1),
  limit: positiveQueryInt(20, 100),
  search: z.string().trim().optional(),
});

export const createTagSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Tag name is required")
    .max(100, "Tag name cannot exceed 100 characters"),
  slug: slugSchema(120).optional(),
  description: z
    .string()
    .trim()
    .max(300, "Description cannot exceed 300 characters")
    .nullable()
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

export const updateTagSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Tag name is required")
      .max(100, "Tag name cannot exceed 100 characters")
      .optional(),
    slug: slugSchema(120).optional(),
    description: z
      .string()
      .trim()
      .max(300, "Description cannot exceed 300 characters")
      .nullable()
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

export type TagQueryInput = z.infer<typeof tagQuerySchema>;
export type CreateTagInput = z.infer<typeof createTagSchema>;
export type UpdateTagInput = z.infer<typeof updateTagSchema>;
