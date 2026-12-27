import { z } from "zod";

export const createUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(120, "Name cannot exceed 120 characters"),

  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .max(255, "Email cannot exceed 255 characters"),

  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password cannot exceed 128 characters"),

  roleIds: z
    .array(z.string().uuid("Invalid role ID"))
    .min(1, "At least one role must be assigned")
    .max(20, "Cannot assign more than 20 roles"),
});


export const updateUserSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(120, "Name cannot exceed 120 characters")
      .optional(),

    email: z
      .string()
      .trim()
      .email("Invalid email address")
      .max(255, "Email cannot exceed 255 characters")
      .optional(),

    status: z
      .enum(["PENDING", "ACTIVE", "SUSPENDED", "DEACTIVATED"])
      .optional(),

    roleIds: z
      .array(z.string().uuid("Invalid role ID"))
      .min(1, "At least one role must be assigned")
      .max(20, "Cannot assign more than 20 roles")
      .optional(),
  })
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    {
      message: "At least one field must be provided",
    },
  );