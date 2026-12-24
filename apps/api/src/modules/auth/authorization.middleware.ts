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