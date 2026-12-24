import { createHash, randomBytes } from "node:crypto";
import { verifyPassword } from "../../utils/password.js";
import {
  findUserByEmail,
  updateLastLogin,
  createSession,
  findSessionByTokenHash,
  updateSessionActivity,
  revokeSession,
  deleteInactiveSessions,
} from "./auth.repository.js";

const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000;

// Hash session token before database storage
const hashSessionToken = (token: string): string => {
  return createHash("sha256").update(token).digest("hex");
};

// Login
export const loginUser = async (
  email: string,
  password: string,
  userAgent: string | null,
) => {
  const user = await findUserByEmail(email.toLowerCase().trim());

  if (!user || user.status !== "ACTIVE") {
    return null;
  }

  const passwordIsValid = await verifyPassword(
    user.passwordHash,
    password,
  );

  if (!passwordIsValid) {
    return null;
  }

  const token = randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_DURATION);

  await createSession({
    userId: user.id,
    tokenHash,
    userAgent,
    expiresAt,
  });

  await updateLastLogin(user.id);

  return {
    token,
    expiresAt,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      status: user.status,
    },
  };
};

// Logout
export const logoutUser = async (token: string) => {
  const tokenHash = hashSessionToken(token);

  await revokeSession(tokenHash);
};

// Get authenticated user from session
export const getAuthenticatedUser = async (token: string) => {
  const tokenHash = hashSessionToken(token);

  const session = await findSessionByTokenHash(tokenHash);

  if (
    !session ||
    session.revokedAt ||
    session.expiresAt <= new Date() ||
    session.user.status !== "ACTIVE"
  ) {
    return null;
  }

  await updateSessionActivity(session.id);

  return session.user;
};


export const cleanupInactiveSessions = async () => {
  const result = await deleteInactiveSessions();

  return {
    deletedCount: result.count,
  };
};