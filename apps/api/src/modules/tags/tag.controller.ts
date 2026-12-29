import type { Request, Response, NextFunction } from "express";
import { AppError } from "../../utils/app-error.js";
import {
  createTag,
  deleteTag,
  getAllTags,
  getPublicTagBySlug,
  getPublicTags,
  getTagById,
  updateTag,
} from "./tag.service.js";
import type { TagQueryInput } from "./tag.validation.js";

// GET /api/v1/tags/public
export const getPublicTagsController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const query = res.locals.query as TagQueryInput;
    const result = await getPublicTags(query);

    res.status(200).json({
      success: true,
      data: result.tags,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/tags/public/:slug
export const getPublicTagBySlugController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const slug = req.params.slug;

    if (typeof slug !== "string" || !slug.trim()) {
      throw new AppError("Invalid tag slug", 400);
    }

    const tag = await getPublicTagBySlug(slug.trim().toLowerCase());

    res.status(200).json({
      success: true,
      data: tag,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/tags
export const getTagsController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const query = res.locals.query as TagQueryInput;
    const result = await getAllTags(query);

    res.status(200).json({
      success: true,
      data: result.tags,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/tags/:id
export const getTagByIdController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid tag ID", 400);
    }

    const tag = await getTagById(id);

    res.status(200).json({
      success: true,
      data: tag,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/tags
export const createTagController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const tag = await createTag(req.body);

    res.status(201).json({
      success: true,
      message: "Tag created successfully",
      data: tag,
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/v1/tags/:id
export const updateTagController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid tag ID", 400);
    }

    const tag = await updateTag(id, req.body);

    res.status(200).json({
      success: true,
      message: "Tag updated successfully",
      data: tag,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/v1/tags/:id
export const deleteTagController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid tag ID", 400);
    }

    const tag = await deleteTag(id);

    res.status(200).json({
      success: true,
      message: "Tag deleted successfully",
      data: tag,
    });
  } catch (error) {
    next(error);
  }
};
