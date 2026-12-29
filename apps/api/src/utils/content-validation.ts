import { z } from "zod";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const slugSchema = (maxLength: number) =>
  z
    .string()
    .trim()
    .min(1, "Slug is required")
    .max(maxLength, `Slug cannot exceed ${maxLength} characters`)
    .regex(
      SLUG_REGEX,
      "Slug must contain only lowercase letters, numbers, and hyphens",
    );

export const slugify = (value: string): string =>
  value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const httpUrlSchema = z
  .string()
  .trim()
  .max(2048, "URL cannot exceed 2048 characters")
  .refine(
    (value) => {
      try {
        const parsed = new URL(value);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "URL must be a valid HTTP or HTTPS URL" },
  );

// Avoid z.coerce.boolean() because Boolean("false") evaluates to true
export const booleanQuerySchema = z
  .enum(["true", "false"])
  .transform((value) => value === "true")
  .optional();

export const parentIdFilterSchema = z
  .union([z.literal("root"), z.uuid("Invalid parent category ID")])
  .optional();
