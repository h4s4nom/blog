import type { Prisma } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { slugify } from "../../utils/content-validation.js";
import {
  countCategories,
  createCategory as createCategoryRepository,
  deleteCategory as deleteCategoryRepository,
  findAllCategories,
  findCategoryById,
  findCategoryBySlug,
  findPublicCategories,
  findPublicCategoryBySlug,
  updateCategory as updateCategoryRepository,
  type CategoryCreateData,
  type CategoryUpdateData,
} from "./category.repository.js";
import type {
  CategoryQueryInput,
  CreateCategoryInput,
  PublicCategoryQueryInput,
  UpdateCategoryInput,
} from "./category.validation.js";

const MAX_CATEGORY_SLUG_LENGTH = 150;

const buildSearchFilter = (search?: string): Prisma.CategoryWhereInput => {
  if (!search) {
    return {};
  }

  return {
    OR: [
      { name: { contains: search, mode: "insensitive" } },
      { slug: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
    ],
  };
};

const buildParentFilter = (parentId?: string): Prisma.CategoryWhereInput => {
  if (!parentId) {
    return {};
  }

  return {
    parentId: parentId === "root" ? null : parentId,
  };
};

const resolveSlug = (name: string, providedSlug?: string): string => {
  const candidate = providedSlug ?? slugify(name);

  if (!candidate) {
    throw new AppError(
      "Could not generate a valid slug from name. Please provide a slug explicitly.",
      400,
    );
  }

  if (candidate.length > MAX_CATEGORY_SLUG_LENGTH) {
    throw new AppError(
      `Slug cannot exceed ${MAX_CATEGORY_SLUG_LENGTH} characters`,
      400,
    );
  }

  return candidate;
};

type PublicCategoryRecord = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  position: number;
  seoTitle: string | null;
  seoDescription: string | null;
  canonicalUrl: string | null;
  noIndex: boolean;
  noFollow: boolean;
  ogImageUrl: string | null;
  _count: {
    articles: number;
  };
};

const toPublicCategoryDto = (category: PublicCategoryRecord) => ({
  id: category.id,
  name: category.name,
  slug: category.slug,
  description: category.description,
  parentId: category.parentId,
  position: category.position,
  seoTitle: category.seoTitle,
  seoDescription: category.seoDescription,
  canonicalUrl: category.canonicalUrl,
  noIndex: category.noIndex,
  noFollow: category.noFollow,
  ogImageUrl: category.ogImageUrl,
  articleCount: category._count.articles,
});

export const getPublicCategories = async (query: PublicCategoryQueryInput) => {
  const now = new Date();
  const where: Prisma.CategoryWhereInput = {
    isActive: true,
    ...buildParentFilter(query.parentId),
    ...buildSearchFilter(query.search),
  };

  const skip = (query.page - 1) * query.limit;

  const [categories, total] = await Promise.all([
    findPublicCategories(where, skip, query.limit, now),
    countCategories(where),
  ]);

  return {
    categories: categories.map(toPublicCategoryDto),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
};

export const getPublicCategoryBySlug = async (slug: string) => {
  const now = new Date();
  const category = await findPublicCategoryBySlug(slug, now);

  if (!category) {
    throw new AppError("Category not found", 404);
  }

  return {
    ...toPublicCategoryDto(category),
    children: category.children.map((child) => ({
      id: child.id,
      name: child.name,
      slug: child.slug,
      description: child.description,
      position: child.position,
    })),
  };
};

export const getAllCategories = async (query: CategoryQueryInput) => {
  const where: Prisma.CategoryWhereInput = {
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...buildParentFilter(query.parentId),
    ...buildSearchFilter(query.search),
  };

  const skip = (query.page - 1) * query.limit;

  const [categories, total] = await Promise.all([
    findAllCategories(where, skip, query.limit),
    countCategories(where),
  ]);

  return {
    categories,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
};

export const getCategoryById = async (id: string) => {
  const category = await findCategoryById(id);

  if (!category) {
    throw new AppError("Category not found", 404);
  }

  return category;
};

export const createCategory = async (input: CreateCategoryInput) => {
  const slug = resolveSlug(input.name, input.slug);

  const existingSlug = await findCategoryBySlug(slug);

  if (existingSlug) {
    throw new AppError("Category slug already exists", 409);
  }

  const createData: CategoryCreateData = {
    name: input.name,
    slug,
    ...(input.description !== undefined && { description: input.description }),
    ...(input.parentId !== undefined && { parentId: input.parentId }),
    ...(input.isActive !== undefined && { isActive: input.isActive }),
    ...(input.position !== undefined && { position: input.position }),
    ...(input.seoTitle !== undefined && { seoTitle: input.seoTitle }),
    ...(input.seoDescription !== undefined && {
      seoDescription: input.seoDescription,
    }),
    ...(input.canonicalUrl !== undefined && {
      canonicalUrl: input.canonicalUrl,
    }),
    ...(input.noIndex !== undefined && { noIndex: input.noIndex }),
    ...(input.noFollow !== undefined && { noFollow: input.noFollow }),
    ...(input.ogImageUrl !== undefined && { ogImageUrl: input.ogImageUrl }),
  };

  return createCategoryRepository(createData);
};

export const updateCategory = async (
  id: string,
  input: UpdateCategoryInput,
) => {
  const existing = await findCategoryById(id);

  if (!existing) {
    throw new AppError("Category not found", 404);
  }

  const updateData: CategoryUpdateData = {};

  if (input.name !== undefined) {
    updateData.name = input.name;
  }

  if (input.slug !== undefined) {
    const categoryWithSlug = await findCategoryBySlug(input.slug);

    if (categoryWithSlug && categoryWithSlug.id !== id) {
      throw new AppError("Category slug already exists", 409);
    }

    updateData.slug = input.slug;
  }

  if (input.description !== undefined) {
    updateData.description = input.description;
  }

  if (input.parentId !== undefined) {
    updateData.parentId = input.parentId;
  }

  if (input.isActive !== undefined) {
    updateData.isActive = input.isActive;
  }

  if (input.position !== undefined) {
    updateData.position = input.position;
  }

  if (input.seoTitle !== undefined) {
    updateData.seoTitle = input.seoTitle;
  }

  if (input.seoDescription !== undefined) {
    updateData.seoDescription = input.seoDescription;
  }

  if (input.canonicalUrl !== undefined) {
    updateData.canonicalUrl = input.canonicalUrl;
  }

  if (input.noIndex !== undefined) {
    updateData.noIndex = input.noIndex;
  }

  if (input.noFollow !== undefined) {
    updateData.noFollow = input.noFollow;
  }

  if (input.ogImageUrl !== undefined) {
    updateData.ogImageUrl = input.ogImageUrl;
  }

  return updateCategoryRepository(id, updateData);
};

export const deleteCategory = async (id: string) => {
  return deleteCategoryRepository(id);
};
