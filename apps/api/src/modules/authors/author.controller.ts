import type { Request, Response, NextFunction } from "express";
import { AppError } from "../../utils/app-error.js";
import {
  createAuthor,
  getAllAuthors,
  getAuthorById,
  getPublicAuthorArticles,
  getPublicAuthorBySlug,
  getPublicAuthors,
  updateAuthor,
  updateAuthorStatus,
} from "./author.service.js";
import type {
  AuthorQueryInput,
  PublicAuthorArticlesQueryInput,
  PublicAuthorQueryInput,
} from "./author.validation.js";

// GET /api/v1/authors/public
export const getPublicAuthorsController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const query = res.locals.query as PublicAuthorQueryInput;
    const result = await getPublicAuthors(query);

    res.status(200).json({
      success: true,
      data: result.authors,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/authors/public/:slug
export const getPublicAuthorBySlugController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const slug = req.params.slug;

    if (typeof slug !== "string" || !slug.trim()) {
      throw new AppError("Invalid author slug", 400);
    }

    const author = await getPublicAuthorBySlug(slug.trim().toLowerCase());

    res.status(200).json({
      success: true,
      data: author,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/authors/public/:slug/articles
export const getPublicAuthorArticlesController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const slug = req.params.slug;

    if (typeof slug !== "string" || !slug.trim()) {
      throw new AppError("Invalid author slug", 400);
    }

    const query = res.locals.query as PublicAuthorArticlesQueryInput;
    const result = await getPublicAuthorArticles(
      slug.trim().toLowerCase(),
      query,
    );

    res.status(200).json({
      success: true,
      data: result.articles,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/authors
export const getAuthorsController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const query = res.locals.query as AuthorQueryInput;
    const result = await getAllAuthors(query);

    res.status(200).json({
      success: true,
      data: result.authors,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/authors/:id
export const getAuthorByIdController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid author ID", 400);
    }

    const author = await getAuthorById(id);

    res.status(200).json({
      success: true,
      data: author,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/authors
export const createAuthorController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const author = await createAuthor(req.body);

    res.status(201).json({
      success: true,
      message: "Author profile created successfully",
      data: author,
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/v1/authors/:id
export const updateAuthorController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid author ID", 400);
    }

    const author = await updateAuthor(id, req.body);

    res.status(200).json({
      success: true,
      message: "Author profile updated successfully",
      data: author,
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/v1/authors/:id/status
export const updateAuthorStatusController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid author ID", 400);
    }

    const author = await updateAuthorStatus(id, req.body);

    res.status(200).json({
      success: true,
      message: "Author profile status updated successfully",
      data: author,
    });
  } catch (error) {
    next(error);
  }
};
