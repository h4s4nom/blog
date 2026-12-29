
import { prisma } from "../../config/database.js";
import type { Prisma } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";

// Find users with pagination and filters
export const findAllUsers = (
  where: Prisma.UserWhereInput,
  skip: number,
  take: number,
) => {
  return prisma.user.findMany({
    where,
    skip,
    take,
    select: {
      id: true,
      name: true,
      email: true,
      status: true,
      emailVerifiedAt: true,
      lastLoginAt: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
};

// Count users matching the filters
export const countUsers = (where: Prisma.UserWhereInput) => {
  return prisma.user.count({ where });
};

// Find a user by ID

// Find a user by ID with assigned roles and permissions
export const findUserById = (id: string) => {
  return prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      status: true,
      emailVerifiedAt: true,
      lastLoginAt: true,
      createdAt: true,
      updatedAt: true,

      roles: {
        select: {
          role: {
            select: {
              id: true,
              name: true,
              slug: true,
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
      },
    },
  });
};


// Find roles by their IDs
export const findRolesByIds = (roleIds: string[]) => {
  return prisma.role.findMany({
    where: {
      id: {
        in: roleIds,
      },
    },
    select: {
      id: true,
      slug: true,
    },
  });
};

// Count active users assigned to a role within a transaction
const countActiveUsersByRoleSlug = (
  tx: Prisma.TransactionClient,
  roleSlug: string,
) => {
  return tx.user.count({
    where: {
      status: "ACTIVE",
      roles: {
        some: {
          role: {
            slug: roleSlug,
          },
        },
      },
    },
  });
};

type UpdateUserData = {
  name?: string;
  email?: string;
  status?: "PENDING" | "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
  roleIds?: string[];
};

type UserMutationOptions = {
  protectLastSuperAdminRoleSlug?: string;
};

export const updateUser = (
  id: string,
  data: UpdateUserData,
  options: UserMutationOptions = {},
) => {
  return prisma.$transaction(async (tx) => {
    if (options.protectLastSuperAdminRoleSlug) {
      const activeSuperAdminCount = await countActiveUsersByRoleSlug(
        tx,
        options.protectLastSuperAdminRoleSlug,
      );

      if (activeSuperAdminCount <= 1) {
        throw new AppError(
          "Cannot deactivate or remove the Super Admin role from the last active Super Admin",
          409,
        );
      }
    }

    const user = await tx.user.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.email !== undefined && { email: data.email }),
        ...(data.status !== undefined && { status: data.status }),

        ...(data.roleIds !== undefined && {
          roles: {
            deleteMany: {},
            create: data.roleIds.map((roleId) => ({
              role: {
                connect: { id: roleId },
              },
            })),
          },
        }),
      },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        emailVerifiedAt: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
        roles: {
          select: {
            role: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
        },
      },
    });

    if (data.status !== undefined && data.status !== "ACTIVE") {
      await tx.session.updateMany({
        where: {
          userId: id,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });
    }

    return user;
  });
};


type CreateUserData = {
  name: string;
  email: string;
  passwordHash: string;
  roleIds: string[];
};

export const createUser = (data: CreateUserData) => {
  return prisma.$transaction(async (tx) => {
    return tx.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,

        roles: {
          create: data.roleIds.map((roleId) => ({
            role: {
              connect: { id: roleId },
            },
          })),
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        emailVerifiedAt: true,
        createdAt: true,
        updatedAt: true,
        roles: {
          select: {
            role: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
        },
      },
    });
  });
};



// Find a user by email
export const findUserByEmail = (email: string) => {
  return prisma.user.findUnique({
    where: { email },
  });
};



// Soft delete user

export const deleteUser = (id: string, options: UserMutationOptions = {}) =>
  prisma.$transaction(async (tx) => {
    if (options.protectLastSuperAdminRoleSlug) {
      const activeSuperAdminCount = await countActiveUsersByRoleSlug(
        tx,
        options.protectLastSuperAdminRoleSlug,
      );

      if (activeSuperAdminCount <= 1) {
        throw new AppError(
          "Cannot deactivate the last active Super Admin",
          409,
        );
      }
    }

    // Deactivate user
    const user = await tx.user.update({
      where: { id },
      data: {
        status: "DEACTIVATED",
      },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        updatedAt: true,
      },
    });

    // Revoke all active sessions
    const revokedSessions = await tx.session.updateMany({
      where: {
        userId: id,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return {
      user,
      revokedSessionsCount: revokedSessions.count,
    };
  });
