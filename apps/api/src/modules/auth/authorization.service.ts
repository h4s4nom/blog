import { prisma } from "../../config/database.js";

// Get all permissions assigned to a user
export const getUserPermissions = async (userId: string) => {
  const userRoles = await prisma.userRole.findMany({
    where: {
      userId,
    },
    select: {
      role: {
        select: {
          permissions: {
            select: {
              permission: {
                select: {
                  key: true,
                },
              },
            },
          },
        },
      },
    },
  });

  // Combine permissions from all assigned roles
  const permissions = userRoles.flatMap((userRole) =>
    userRole.role.permissions.map(
      (rolePermission) => rolePermission.permission.key,
    ),
  );

  // Remove duplicate permissions
  return [...new Set(permissions)];
};