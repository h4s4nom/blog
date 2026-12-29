import { z } from "zod";
import { positiveQueryInt } from "../../middlewares/validate.middleware.js";

export const mediaQuerySchema = z
  .object({
    page: positiveQueryInt(1),
    limit: positiveQueryInt(20, 100),
    // The repository can match this term against originalFilename and displayName.
    search: z.string().trim().max(255).optional(),
    resourceType: z.enum(["IMAGE", "VIDEO", "RAW"]).optional(),
    status: z.enum(["PENDING", "PROCESSING", "READY", "FAILED"]).optional(),
    sortBy: z.enum(["createdAt", "updatedAt", "displayName"]).default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  })
  .strict();

export const updateMediaSchema = z
  .object({
    displayName: z.string().trim().max(255).nullable().optional(),
    altText: z.string().trim().max(500).nullable().optional(),
    caption: z.string().trim().max(500).nullable().optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    expectedUpdatedAt: z.iso.datetime({
      offset: true,
      message: "expectedUpdatedAt must be a valid ISO timestamp",
    }),
  })
  .strict()
  .refine(
    ({ displayName, altText, caption, description }) =>
      [displayName, altText, caption, description].some(
        (value) => value !== undefined,
      ),
    { message: "At least one metadata field must be provided" },
  );
