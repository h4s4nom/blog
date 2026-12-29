import { z } from "zod";
import { positiveQueryInt } from "../../middlewares/validate.middleware.js";
import {
  booleanQuerySchema,
  httpUrlSchema,
  slugSchema,
} from "../../utils/content-validation.js";

const socialLinkUrlSchema = httpUrlSchema.nullable().optional();

export const socialLinksSchema = z
  .object({
    twitter: socialLinkUrlSchema,
    x: socialLinkUrlSchema,
    linkedin: socialLinkUrlSchema,
    github: socialLinkUrlSchema,
    facebook: socialLinkUrlSchema,
    instagram: socialLinkUrlSchema,
    youtube: socialLinkUrlSchema,
    tiktok: socialLinkUrlSchema,
    medium: socialLinkUrlSchema,
    substack: socialLinkUrlSchema,
  })
  .strict();

export const publicAuthorQuerySchema = z.object({
  page: positiveQueryInt(1),
  limit: positiveQueryInt(12, 50),
  search: z.string().trim().optional(),
});

export const publicAuthorArticlesQuerySchema = z.object({
  page: positiveQueryInt(1),
  limit: positiveQueryInt(12, 50),
});

export const authorQuerySchema = z.object({
  page: positiveQueryInt(1),
  limit: positiveQueryInt(20, 100),
  search: z.string().trim().optional(),
  isActive: booleanQuerySchema,
  userId: z.uuid("Invalid user ID").optional(),
});

export const createAuthorSchema = z
  .object({
    userId: z.uuid("Invalid user ID"),
    displayName: z
      .string()
      .trim()
      .min(1, "Display name is required")
      .max(120, "Display name cannot exceed 120 characters"),
    slug: slugSchema(150).optional(),
    bio: z
      .string()
      .trim()
      .max(2000, "Bio cannot exceed 2000 characters")
      .nullable()
      .optional(),
    avatarImageId: z.uuid("Invalid avatar image ID").nullable().optional(),
    websiteUrl: httpUrlSchema.nullable().optional(),
    socialLinks: socialLinksSchema.nullable().optional(),
  })
  .strict();

// Intentionally excludes userId (immutable) and isActive (managed exclusively via PATCH /:id/status)
export const updateAuthorSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(1, "Display name is required")
      .max(120, "Display name cannot exceed 120 characters")
      .optional(),
    slug: slugSchema(150).optional(),
    bio: z
      .string()
      .trim()
      .max(2000, "Bio cannot exceed 2000 characters")
      .nullable()
      .optional(),
    avatarImageId: z.uuid("Invalid avatar image ID").nullable().optional(),
    websiteUrl: httpUrlSchema.nullable().optional(),
    socialLinks: socialLinksSchema.nullable().optional(),
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one updatable field must be provided",
  });

export const updateAuthorStatusSchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict();

export type PublicAuthorQueryInput = z.infer<typeof publicAuthorQuerySchema>;
export type PublicAuthorArticlesQueryInput = z.infer<
  typeof publicAuthorArticlesQuerySchema
>;
export type AuthorQueryInput = z.infer<typeof authorQuerySchema>;
export type CreateAuthorInput = z.infer<typeof createAuthorSchema>;
export type UpdateAuthorInput = z.infer<typeof updateAuthorSchema>;
export type UpdateAuthorStatusInput = z.infer<typeof updateAuthorStatusSchema>;
