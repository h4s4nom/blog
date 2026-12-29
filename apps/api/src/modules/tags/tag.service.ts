import type { Prisma } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { slugify } from "../../utils/content-validation.js";
import {
  countTags,
  createTag as createTagRepository,
  deleteTag as deleteTagRepository,
  findAllTags,
  findPublicTagBySlug,
  findPublicTags,
  findTagById,
  findTagByName,
  findTagBySlug,
  updateTag as updateTagRepository,
  type TagCreateData,
  type TagUpdateData,
} from "./tag.repository.js";
import type {
  CreateTagInput,
  TagQueryInput,
  UpdateTagInput,
} from "./tag.validation.js";

const MAX_TAG_SLUG_LENGTH = 120;

const buildSearchFilter = (search?: string): Prisma.TagWhereInput => {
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

const resolveSlug = (name: string, providedSlug?: string): string => {
  const candidate = providedSlug ?? slugify(name);

  if (!candidate) {
    throw new AppError(
      "Could not generate a valid slug from name. Please provide a slug explicitly.",
      400,
    );
  }

  if (candidate.length > MAX_TAG_SLUG_LENGTH) {
    throw new AppError(
      `Slug cannot exceed ${MAX_TAG_SLUG_LENGTH} characters`,
      400,
    );
  }

  return candidate;
};

type PublicTagRecord = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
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

const toPublicTagDto = (tag: PublicTagRecord) => ({
  id: tag.id,
  name: tag.name,
  slug: tag.slug,
  description: tag.description,
  seoTitle: tag.seoTitle,
  seoDescription: tag.seoDescription,
  canonicalUrl: tag.canonicalUrl,
  noIndex: tag.noIndex,
  noFollow: tag.noFollow,
  ogImageUrl: tag.ogImageUrl,
  articleCount: tag._count.articles,
});

export const getPublicTags = async (query: TagQueryInput) => {
  const now = new Date();
  const where = buildSearchFilter(query.search);
  const skip = (query.page - 1) * query.limit;

  const [tags, total] = await Promise.all([
    findPublicTags(where, skip, query.limit, now),
    countTags(where),
  ]);

  return {
    tags: tags.map(toPublicTagDto),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
};

export const getPublicTagBySlug = async (slug: string) => {
  const now = new Date();
  const tag = await findPublicTagBySlug(slug, now);

  if (!tag) {
    throw new AppError("Tag not found", 404);
  }

  return toPublicTagDto(tag);
};

export const getAllTags = async (query: TagQueryInput) => {
  const where = buildSearchFilter(query.search);
  const skip = (query.page - 1) * query.limit;

  const [tags, total] = await Promise.all([
    findAllTags(where, skip, query.limit),
    countTags(where),
  ]);

  return {
    tags,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
};

export const getTagById = async (id: string) => {
  const tag = await findTagById(id);

  if (!tag) {
    throw new AppError("Tag not found", 404);
  }

  return tag;
};

export const createTag = async (input: CreateTagInput) => {
  const slug = resolveSlug(input.name, input.slug);

  const [existingName, existingSlug] = await Promise.all([
    findTagByName(input.name),
    findTagBySlug(slug),
  ]);

  if (existingName) {
    throw new AppError("Tag name already exists", 409);
  }

  if (existingSlug) {
    throw new AppError("Tag slug already exists", 409);
  }

  const createData: TagCreateData = {
    name: input.name,
    slug,
    ...(input.description !== undefined && { description: input.description }),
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

  return createTagRepository(createData);
};

export const updateTag = async (id: string, input: UpdateTagInput) => {
  const existing = await findTagById(id);

  if (!existing) {
    throw new AppError("Tag not found", 404);
  }

  const updateData: TagUpdateData = {};

  if (input.name !== undefined) {
    const tagWithName = await findTagByName(input.name);

    if (tagWithName && tagWithName.id !== id) {
      throw new AppError("Tag name already exists", 409);
    }

    updateData.name = input.name;
  }

  if (input.slug !== undefined) {
    const tagWithSlug = await findTagBySlug(input.slug);

    if (tagWithSlug && tagWithSlug.id !== id) {
      throw new AppError("Tag slug already exists", 409);
    }

    updateData.slug = input.slug;
  }

  if (input.description !== undefined) {
    updateData.description = input.description;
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

  return updateTagRepository(id, updateData);
};

export const deleteTag = async (id: string) => {
  return deleteTagRepository(id);
};
