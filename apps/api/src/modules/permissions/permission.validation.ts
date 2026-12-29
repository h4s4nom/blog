
import { z } from "zod";
import { positiveQueryInt } from "../../middlewares/validate.middleware.js";

// Validate permission listing query
export const permissionQuerySchema = z.object({
  page: positiveQueryInt(1),
  limit: positiveQueryInt(20, 100),
  search: z.string().trim().optional(),
  group: z.string().trim().optional(),
});

// Validate role permission assignment
export const rolePermissionSchema = z.object({
  permissionIds: z
    .array(z.string().uuid())
    .min(1, "At least one permission ID is required")
    .max(100, "You can submit up to 100 permission IDs"),
});
