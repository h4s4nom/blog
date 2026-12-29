import type { Request, Response, NextFunction } from "express";
import { AppError } from "../../utils/app-error.js";
import {
  getMediaList as getMediaListService,
  getMediaDetails as getMediaDetailsService,
  updateMediaDetails as updateMediaDetailsService,
} from "./media.service.js";
import type { MediaQueryInput, UpdateMediaInput } from "./media.types.js";

// GET /api/v1/media
export const getMediaList = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const query = res.locals.query as MediaQueryInput;
    const result = await getMediaListService(query);

    res.status(200).json({
      success: true,
      data: result.media,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/media/:id
export const getMediaDetails = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;
    if (typeof id !== "string") {
      throw new AppError("Invalid media ID", 400);
    }

    const media = await getMediaDetailsService(id);

    res.status(200).json({
      success: true,
      data: media,
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/v1/media/:id
export const updateMediaDetails = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;
    if (typeof id !== "string") {
      throw new AppError("Invalid media ID", 400);
    }

    const media = await updateMediaDetailsService(id, req.body as UpdateMediaInput);

    res.status(200).json({
      success: true,
      message: "Media asset updated successfully",
      data: media,
    });
  } catch (error) {
    next(error);
  }
};
