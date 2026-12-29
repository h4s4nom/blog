import type { Request, Response, NextFunction } from "express";
import { getUserPermissions } from "./authorization.service.js";

export const requirePermission = (requiredPermission: string) => {
  return async (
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

      if (!permissions.includes(requiredPermission)) {
        res.status(403).json({
          success: false,
          message: "You do not have permission to perform this action",
        });
        return;
      }

      res.locals.permissions = permissions;

      next();
    } catch (error) {
      next(error);
    }
  };
};

// Route-level gate allowing access when the user holds at least one listed permission.
// Exact transition/ownership rules must still be enforced in service/repository logic.
export const requireAnyPermission = (requiredPermissions: string[]) => {
  return async (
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
      const hasRequiredPermission = requiredPermissions.some((permission) =>
        permissions.includes(permission),
      );

      if (!hasRequiredPermission) {
        res.status(403).json({
          success: false,
          message: "You do not have permission to perform this action",
        });
        return;
      }

      res.locals.permissions = permissions;

      next();
    } catch (error) {
      next(error);
    }
  };
};