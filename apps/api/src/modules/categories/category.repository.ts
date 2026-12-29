import { prisma } from "../../config/database.js";
import type { Prisma } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";

const MAX_HIERARCHY_DEPTH = 50;

// Serialize category hierarchy mutations and deletions across concurrent requests
const acquireCategoryHierarchyLock = async (tx: Prisma.TransactionClient) => {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('blog_platform_category_hierarchy'))`;
};

const assertNoCircularHierarchy = async (
  tx: Prisma.TransactionClient,
  categoryId: string,
  newParentId: string,
) => {
  if (newParentId === categoryId) {
    throw new AppError("A category cannot be its own parent", 400);
  }

  const visited = new Set<string>([categoryId]);
  let currentParentId: string | null = newParentId;
  let depth = 0;

  while (currentParentId !== null) {
    if (visited.has(currentParentId)) {
      throw new AppError("Circular category hierarchy is not allowed", 400);
    }

    if (depth >= MAX_HIERARCHY_DEPTH) {
      throw new AppError("Category hierarchy exceeds maximum allowed depth", 400);
    }

    visited.add(currentParentId);

    const parent: { id: string; parentId: string | null } | null =
      await tx.category.findUnique({
        where: { id: currentParentId },
        select: { id: true, parentId: true },
      });

    if (!parent) {
      if (depth === 0) {
        throw new AppError("Parent category not found", 400);
      }

      break;
    }

    currentParentId = parent.parentId;
    depth += 1;
  }
};

const adminCategorySelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  parentId: true,
  isActive: true,
  position: true,
  seoTitle: true,
  seoDescription: true,
  canonicalUrl: true,
  noIndex: true,
  noFollow: true,
  ogImageUrl: true,
  createdAt: true,
  updatedAt: true,
  parent: {
    select: {
      id: true,
      name: true,
      slug: true,
      isActive: true,
    },
  },
  _count: {
    select: {
      articles: true,
      children: true,
    },
  },
} satisfies Prisma.CategorySelect;

const publicCategorySelect = (now: Date) =>
  ({
    id: true,
    name: true,
    slug: true,
    description: true,
    parentId: true,
    position: true,
    seoTitle: true,
    seoDescription: true,
    canonicalUrl: true,
    noIndex: true,
    noFollow: true,
    ogImageUrl: true,
    _count: {
      select: {
        articles: {
          where: {
            article: {
              status: "PUBLISHED",
              publishedAt: { lte: now },
            },
          },
        },
      },
    },
  }) satisfies Prisma.CategorySelect;

export const findAllCategories = (
  where: Prisma.CategoryWhereInput,
  skip: number,
  take: number,
) => {
  return prisma.category.findMany({
    where,
    skip,
    take,
    orderBy: [{ position: "asc" }, { name: "asc" }],
    select: adminCategorySelect,
  });
};

export const countCategories = (where: Prisma.CategoryWhereInput) => {
  return prisma.category.count({ where });
};

export const findCategoryById = (id: string) => {
  return prisma.category.findUnique({
    where: { id },
    select: {
      ...adminCategorySelect,
      children: {
        orderBy: [{ position: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          slug: true,
          isActive: true,
          position: true,
        },
      },
    },
  });
};

export const findCategoryBySlug = (slug: string) => {
  return prisma.category.findUnique({
    where: { slug },
    select: { id: true, slug: true },
  });
};

export const findPublicCategories = (
  where: Prisma.CategoryWhereInput,
  skip: number,
  take: number,
  now: Date,
) => {
  return prisma.category.findMany({
    where,
    skip,
    take,
    orderBy: [{ position: "asc" }, { name: "asc" }],
    select: publicCategorySelect(now),
  });
};

export const findPublicCategoryBySlug = (slug: string, now: Date) => {
  return prisma.category.findFirst({
    where: { slug, isActive: true },
    select: {
      ...publicCategorySelect(now),
      children: {
        where: { isActive: true },
        orderBy: [{ position: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          position: true,
        },
      },
    },
  });
};

export type CategoryCreateData = {
  name: string;
  slug: string;
  description?: string | null;
  parentId?: string | null;
  isActive?: boolean;
  position?: number;
  seoTitle?: string | null;
  seoDescription?: string | null;
  canonicalUrl?: string | null;
  noIndex?: boolean;
  noFollow?: boolean;
  ogImageUrl?: string | null;
};

export type CategoryUpdateData = Partial<CategoryCreateData>;

export const createCategory = (data: CategoryCreateData) => {
  return prisma.$transaction(async (tx) => {
    if (data.parentId) {
      await acquireCategoryHierarchyLock(tx);

      const parent = await tx.category.findUnique({
        where: { id: data.parentId },
        select: { id: true },
      });

      if (!parent) {
        throw new AppError("Parent category not found", 400);
      }
    }

    return tx.category.create({
      data,
      select: adminCategorySelect,
    });
  });
};

export const updateCategory = (id: string, data: CategoryUpdateData) => {
  return prisma.$transaction(async (tx) => {
    if (data.parentId !== undefined) {
      await acquireCategoryHierarchyLock(tx);
    }

    const existing = await tx.category.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      throw new AppError("Category not found", 404);
    }

    if (typeof data.parentId === "string") {
      await assertNoCircularHierarchy(tx, id, data.parentId);
    }

    return tx.category.update({
      where: { id },
      data,
      select: adminCategorySelect,
    });
  });
};

export const deleteCategory = (id: string) => {
  return prisma.$transaction(async (tx) => {
    await acquireCategoryHierarchyLock(tx);

    const existing = await tx.category.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        slug: true,
        _count: {
          select: {
            children: true,
            articles: true,
          },
        },
      },
    });

    if (!existing) {
      throw new AppError("Category not found", 404);
    }

    if (existing._count.children > 0) {
      throw new AppError(
        "Cannot delete a category that has subcategories",
        409,
      );
    }

    if (existing._count.articles > 0) {
      throw new AppError(
        "Cannot delete a category assigned to articles",
        409,
      );
    }

    return tx.category.delete({
      where: { id },
      select: {
        id: true,
        name: true,
        slug: true,
      },
    });
  });
};
