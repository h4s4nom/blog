import type { Request, Response, NextFunction } from "express";
import { loginUser, logoutUser, getAuthenticatedUser } from "./auth.service.js";
import { getUserPermissions } from "./authorization.service.js";

const SESSION_COOKIE_NAME = "bp_session";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

// Read session token from request cookies
const getSessionToken = (req: Request): string | null => {
  const cookieHeader = req.headers.cookie;

  if (!cookieHeader) {
    return null;
  }

  const cookie = cookieHeader
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${SESSION_COOKIE_NAME}=`));

  if (!cookie) {
    return null;
  }

  try {
    return decodeURIComponent(cookie.substring(SESSION_COOKIE_NAME.length + 1));
  } catch {
    return null;
  }
};

// POST /api/v1/auth/login
export const loginController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email, password } = req.body ?? {};

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
      return;
    }

    const userAgentHeader = req.headers["user-agent"];

    const userAgent =
      typeof userAgentHeader === "string" ? userAgentHeader : null;

    const result = await loginUser(email, password, userAgent);

    if (!result) {
      res.status(401).json({
        success: false,
        message: "Invalid credentials or inactive account",
      });
      return;
    }

    res.cookie(SESSION_COOKIE_NAME, result.token, {
      ...COOKIE_OPTIONS,
      expires: result.expiresAt,
    });

    res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        user: result.user,
        expiresAt: result.expiresAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/auth/logout
export const logoutController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const token = getSessionToken(req);

    if (token) {
      await logoutUser(token);
    }

    res.clearCookie("bp_session", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });

    res.status(200).json({
      success: true,
      message: "Logout successful",
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/auth/me
// GET /api/v1/auth/me
export const meController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const token = getSessionToken(req);

    if (!token) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const user = await getAuthenticatedUser(token);

    if (!user) {
      res.clearCookie(SESSION_COOKIE_NAME, COOKIE_OPTIONS);

      res.status(401).json({
        success: false,
        message: "Invalid or expired session",
      });
      return;
    }

    const permissions = await getUserPermissions(user.id);

    res.status(200).json({
      success: true,
      data: {
        user: {
          ...user,
          roles: user.roles.map((item) => item.role),
          permissions,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/auth/permissions
export const permissionsController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user = res.locals.user;

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const permissions = await getUserPermissions(user.id);

    res.status(200).json({
      success: true,
      data: {
        permissions,
      },
    });
  } catch (error) {
    next(error);
  }
};


