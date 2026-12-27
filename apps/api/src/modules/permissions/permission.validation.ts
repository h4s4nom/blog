
import { z } from "zod";

// Validate permission listing query
export const permissionQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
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
