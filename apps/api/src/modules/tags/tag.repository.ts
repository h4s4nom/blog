import { prisma } from "../../config/database.js";
import type { Prisma } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";

const adminTagSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  seoTitle: true,
  seoDescription: true,
  canonicalUrl: true,
  noIndex: true,
  noFollow: true,
  ogImageUrl: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      articles: true,
    },
  },
} satisfies Prisma.TagSelect;

const publicTagSelect = (now: Date) =>
  ({
    id: true,
    name: true,
    slug: true,
    description: true,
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
  }) satisfies Prisma.TagSelect;

export const findAllTags = (
  where: Prisma.TagWhereInput,
  skip: number,
  take: number,
) => {
  return prisma.tag.findMany({
    where,
    skip,
    take,
    orderBy: { name: "asc" },
    select: adminTagSelect,
  });
};

export const countTags = (where: Prisma.TagWhereInput) => {
  return prisma.tag.count({ where });
};

export const findTagById = (id: string) => {
  return prisma.tag.findUnique({
    where: { id },
    select: adminTagSelect,
  });
};

export const findTagBySlug = (slug: string) => {
  return prisma.tag.findUnique({
    where: { slug },
    select: { id: true, slug: true },
  });
};

export const findTagByName = (name: string) => {
  return prisma.tag.findUnique({
    where: { name },
    select: { id: true, name: true },
  });
};

export const findPublicTags = (
  where: Prisma.TagWhereInput,
  skip: number,
  take: number,
  now: Date,
) => {
  return prisma.tag.findMany({
    where,
    skip,
    take,
    orderBy: { name: "asc" },
    select: publicTagSelect(now),
  });
};

export const findPublicTagBySlug = (slug: string, now: Date) => {
  return prisma.tag.findUnique({
    where: { slug },
    select: publicTagSelect(now),
  });
};

export type TagCreateData = {
  name: string;
  slug: string;
  description?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  canonicalUrl?: string | null;
  noIndex?: boolean;
  noFollow?: boolean;
  ogImageUrl?: string | null;
};

export type TagUpdateData = Partial<TagCreateData>;

export const createTag = (data: TagCreateData) => {
  return prisma.tag.create({
    data,
    select: adminTagSelect,
  });
};

export const updateTag = (id: string, data: TagUpdateData) => {
  return prisma.tag.update({
    where: { id },
    data,
    select: adminTagSelect,
  });
};

export const deleteTag = (id: string) => {
  return prisma.$transaction(async (tx) => {
    // Lock the tag row to serialize against concurrent article_tags inserts (FK uses ON DELETE CASCADE)
    const lockedRows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "tags" WHERE "id" = ${id}::uuid FOR UPDATE
    `;

    if (lockedRows.length === 0) {
      throw new AppError("Tag not found", 404);
    }

    const articleCount = await tx.articleTag.count({
      where: { tagId: id },
    });

    if (articleCount > 0) {
      throw new AppError("Cannot delete a tag assigned to articles", 409);
    }

    return tx.tag.delete({
      where: { id },
      select: {
        id: true,
        name: true,
        slug: true,
      },
    });
  });
};
