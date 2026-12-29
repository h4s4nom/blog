import type { Request, Response, NextFunction } from "express";
import { AppError } from "../../utils/app-error.js";
import {
  createCategory,
  deleteCategory,
  getAllCategories,
  getCategoryById,
  getPublicCategories,
  getPublicCategoryBySlug,
  updateCategory,
} from "./category.service.js";
import type {
  CategoryQueryInput,
  PublicCategoryQueryInput,
} from "./category.validation.js";

// GET /api/v1/categories/public
export const getPublicCategoriesController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const query = res.locals.query as PublicCategoryQueryInput;
    const result = await getPublicCategories(query);

    res.status(200).json({
      success: true,
      data: result.categories,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/categories/public/:slug
export const getPublicCategoryBySlugController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const slug = req.params.slug;

    if (typeof slug !== "string" || !slug.trim()) {
      throw new AppError("Invalid category slug", 400);
    }

    const category = await getPublicCategoryBySlug(slug.trim().toLowerCase());

    res.status(200).json({
      success: true,
      data: category,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/categories
export const getCategoriesController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const query = res.locals.query as CategoryQueryInput;
    const result = await getAllCategories(query);

    res.status(200).json({
      success: true,
      data: result.categories,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/categories/:id
export const getCategoryByIdController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid category ID", 400);
    }

    const category = await getCategoryById(id);

    res.status(200).json({
      success: true,
      data: category,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/categories
export const createCategoryController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const category = await createCategory(req.body);

    res.status(201).json({
      success: true,
      message: "Category created successfully",
      data: category,
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/v1/categories/:id
export const updateCategoryController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid category ID", 400);
    }

    const category = await updateCategory(id, req.body);

    res.status(200).json({
      success: true,
      message: "Category updated successfully",
      data: category,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/v1/categories/:id
export const deleteCategoryController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid category ID", 400);
    }

    const category = await deleteCategory(id);

    res.status(200).json({
      success: true,
      message: "Category deleted successfully",
      data: category,
    });
  } catch (error) {
    next(error);
  }
};
