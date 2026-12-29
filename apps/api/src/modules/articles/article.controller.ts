import type { Request, Response, NextFunction } from "express";
import { AppError } from "../../utils/app-error.js";
import {
  archiveArticle,
  createArticle,
  getAllArticles,
  getArticleById,
  getArticleRevisionById,
  getArticleRevisions,
  getPublicArticleBySlug,
  getPublicArticles,
  restoreArticleRevision,
  transitionArticleStatus,
  updateArticle,
} from "./article.service.js";
import type {
  ArticleAccessContext,
  ArticleWorkflowAccessContext,
} from "./article.types.js";
import type {
  ArticleQueryInput,
  PublicArticleQueryInput,
  RevisionQueryInput,
} from "./article.validation.js";

const buildAccessContext = (res: Response): ArticleAccessContext => {
  const requester = res.locals.user;

  if (!requester || typeof requester.id !== "string") {
    throw new AppError("Authentication required", 401);
  }

  const permissions: string[] = Array.isArray(res.locals.permissions)
    ? res.locals.permissions
    : [];

  return {
    requesterId: requester.id,
    canPublish: permissions.includes("article.publish"),
  };
};

const buildWorkflowAccessContext = (
  res: Response,
): ArticleWorkflowAccessContext => {
  const base = buildAccessContext(res);
  const permissions: string[] = Array.isArray(res.locals.permissions)
    ? res.locals.permissions
    : [];

  return {
    ...base,
    canUpdate: permissions.includes("article.update"),
    canDelete: permissions.includes("article.delete"),
  };
};

// GET /api/v1/articles/public
export const getPublicArticlesController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const query = res.locals.query as PublicArticleQueryInput;
    const result = await getPublicArticles(query);

    res.status(200).json({
      success: true,
      data: result.articles,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/articles/public/:slug
export const getPublicArticleBySlugController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const slug = req.params.slug;

    if (typeof slug !== "string" || !slug.trim()) {
      throw new AppError("Invalid article slug", 400);
    }

    const article = await getPublicArticleBySlug(slug.trim().toLowerCase());

    res.status(200).json({
      success: true,
      data: article,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/articles
export const createArticleController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const access = buildAccessContext(res);
    const article = await createArticle(req.body, access);

    res.status(201).json({
      success: true,
      message: "Article created successfully",
      data: article,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/articles
export const getArticlesController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const access = buildAccessContext(res);
    const query = res.locals.query as ArticleQueryInput;
    const result = await getAllArticles(query, access);

    res.status(200).json({
      success: true,
      data: result.articles,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/articles/:id
export const getArticleByIdController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid article ID", 400);
    }

    const access = buildAccessContext(res);
    const article = await getArticleById(id, access);

    res.status(200).json({
      success: true,
      data: article,
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/v1/articles/:id
export const updateArticleController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid article ID", 400);
    }

    const access = buildAccessContext(res);
    const article = await updateArticle(id, req.body, access);

    res.status(200).json({
      success: true,
      message: "Article updated successfully",
      data: article,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/v1/articles/:id
export const archiveArticleController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid article ID", 400);
    }

    const access = buildAccessContext(res);
    const article = await archiveArticle(id, access);

    res.status(200).json({
      success: true,
      message: "Article archived successfully",
      data: article,
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/v1/articles/:id/status
export const transitionArticleStatusController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid article ID", 400);
    }

    const access = buildWorkflowAccessContext(res);
    const article = await transitionArticleStatus(id, req.body, access);

    res.status(200).json({
      success: true,
      message: "Article status updated successfully",
      data: article,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/articles/:id/revisions
export const getArticleRevisionsController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      throw new AppError("Invalid article ID", 400);
    }

    const access = buildAccessContext(res);
    const query = res.locals.query as RevisionQueryInput;
    const result = await getArticleRevisions(id, query, access);

    res.status(200).json({
      success: true,
      data: result.revisions,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/articles/:id/revisions/:revisionId
export const getArticleRevisionByIdController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;
    const revisionId = req.params.revisionId;

    if (typeof id !== "string" || typeof revisionId !== "string") {
      throw new AppError("Invalid article or revision ID", 400);
    }

    const access = buildAccessContext(res);
    const revision = await getArticleRevisionById(id, revisionId, access);

    res.status(200).json({
      success: true,
      data: revision,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/articles/:id/revisions/:revisionId/restore
export const restoreArticleRevisionController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = req.params.id;
    const revisionId = req.params.revisionId;

    if (typeof id !== "string" || typeof revisionId !== "string") {
      throw new AppError("Invalid article or revision ID", 400);
    }

    const access = buildAccessContext(res);
    const article = await restoreArticleRevision(
      id,
      revisionId,
      req.body,
      access,
    );

    res.status(200).json({
      success: true,
      message: "Article revision restored successfully",
      data: article,
    });
  } catch (error) {
    next(error);
  }
};
