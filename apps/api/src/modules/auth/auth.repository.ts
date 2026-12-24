import { prisma } from "../../config/database.js";

// Find user by email for authentication
export const findUserByEmail = (email: string) => {
  return prisma.user.findUnique({
    where: { email },
  });
};

// Update user's last login time
export const updateLastLogin = (userId: string) => {
  return prisma.user.update({
    where: { id: userId },
    data: {
      lastLoginAt: new Date(),
    },
  });
};

// Create a new session
export const createSession = (data: {
  userId: string;
  tokenHash: string;
  userAgent: string | null;
  expiresAt: Date;
}) => {
  return prisma.session.create({
    data,
  });
};

// Find a session by token hash
// Find a session by token hash
export const findSessionByTokenHash = (tokenHash: string) => {
  return prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          createdAt: true,

          // Include assigned roles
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
      },
    },
  });
};

// Update session activity
export const updateSessionActivity = (sessionId: string) => {
  return prisma.session.update({
    where: { id: sessionId },
    data: {
      lastSeenAt: new Date(),
    },
  });
};

// Revoke a session
export const revokeSession = (tokenHash: string) => {
  return prisma.session.updateMany({
    where: {
      tokenHash,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
};

// Delete expired and revoked sessions
export const deleteInactiveSessions = () => {
  return prisma.session.deleteMany({
    where: {
      OR: [
        {
          expiresAt: {
            lt: new Date(),
          },
        },
        {
          revokedAt: {
            not: null,
          },
        },
      ],
    },
  });
};