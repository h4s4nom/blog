import { Prisma } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { slugify } from "../../utils/content-validation.js";
import type { PublicArticleSummaryDto } from "../articles/article.types.js";
import {
  countAuthors,
  countPublishedArticlesByUserIds,
  createAuthorProfile as createAuthorProfileRepository,
  findActiveAuthorUserIdBySlug,
  findAdminAuthorById,
  findAdminAuthors,
  findAuthorBySlug,
  findPublicAuthorBySlug,
  findPublicAuthors,
  findPublishedArticlesByAuthorUserId,
  updateAuthorProfile as updateAuthorProfileRepository,
  updateAuthorProfileStatus as updateAuthorProfileStatusRepository,
  type CreateAuthorRepoData,
  type UpdateAuthorRepoData,
} from "./author.repository.js";
import type {
  AdminAuthorDto,
  PublicAuthorDetailDto,
  PublicAuthorSummaryDto,
  SocialLinks,
} from "./author.types.js";
import type {
  AuthorQueryInput,
  CreateAuthorInput,
  PublicAuthorArticlesQueryInput,
  PublicAuthorQueryInput,
  UpdateAuthorInput,
  UpdateAuthorStatusInput,
} from "./author.validation.js";

const MAX_AUTHOR_SLUG_LENGTH = 150;

const resolveSlug = (displayName: string, providedSlug?: string): string => {
  const candidate = providedSlug ?? slugify(displayName);

  if (!candidate) {
    throw new AppError(
      "Could not generate a valid slug from displayName. Please provide a slug explicitly.",
      400,
    );
  }

  if (candidate.length > MAX_AUTHOR_SLUG_LENGTH) {
    throw new AppError(
      `Slug cannot exceed ${MAX_AUTHOR_SLUG_LENGTH} characters`,
      400,
    );
  }

  return candidate;
};

const buildSearchFilter = (search?: string): Prisma.AuthorProfileWhereInput => {
  if (!search) {
    return {};
  }

  return {
    OR: [
      { displayName: { contains: search, mode: "insensitive" } },
      { slug: { contains: search, mode: "insensitive" } },
      { bio: { contains: search, mode: "insensitive" } },
    ],
  };
};

type RawPublicAuthorSummary = Awaited<
  ReturnType<typeof findPublicAuthors>
>[number];

type RawPublicAuthorDetail = NonNullable<
  Awaited<ReturnType<typeof findPublicAuthorBySlug>>
>;

type RawAdminAuthor = Awaited<ReturnType<typeof findAdminAuthors>>[number];

type RawPublishedAuthorArticle = Awaited<
  ReturnType<typeof findPublishedArticlesByAuthorUserId>
>[0][number];

const toPublicAuthorSummaryDto = (
  author: RawPublicAuthorSummary,
): PublicAuthorSummaryDto => ({
  id: author.id,
  displayName: author.displayName,
  slug: author.slug,
  bio: author.bio,
  avatar: author.avatarImage,
  websiteUrl: author.websiteUrl,
  socialLinks: (author.socialLinks as SocialLinks | null) ?? null,
  articleCount: author.user._count.articleAuthors,
});

const toPublicAuthorDetailDto = (
  author: RawPublicAuthorDetail,
): PublicAuthorDetailDto => ({
  id: author.id,
  displayName: author.displayName,
  slug: author.slug,
  bio: author.bio,
  avatar: author.avatarImage,
  websiteUrl: author.websiteUrl,
  socialLinks: (author.socialLinks as SocialLinks | null) ?? null,
  articleCount: author.user._count.articleAuthors,
  seoTitle: author.user.seoTitle,
  seoDescription: author.user.seoDescription,
  canonicalUrl: author.user.canonicalUrl,
  noIndex: author.user.noIndex,
  noFollow: author.user.noFollow,
  ogImageUrl: author.user.ogImageUrl,
});

const toAdminAuthorDto = (
  author: RawAdminAuthor,
  publishedArticleCount: number,
): AdminAuthorDto => ({
  id: author.id,
  userId: author.userId,
  displayName: author.displayName,
  slug: author.slug,
  bio: author.bio,
  avatar: author.avatarImage,
  websiteUrl: author.websiteUrl,
  socialLinks: (author.socialLinks as SocialLinks | null) ?? null,
  isActive: author.isActive,
  user: {
    id: author.user.id,
    name: author.user.name,
    status: author.user.status,
  },
  seoTitle: author.user.seoTitle,
  seoDescription: author.user.seoDescription,
  canonicalUrl: author.user.canonicalUrl,
  noIndex: author.user.noIndex,
  noFollow: author.user.noFollow,
  ogImageUrl: author.user.ogImageUrl,
  totalArticleCount: author.user._count.articleAuthors,
  publishedArticleCount,
  createdAt: author.createdAt,
  updatedAt: author.updatedAt,
});

const toPublishedAuthorArticleDto = (
  article: RawPublishedAuthorArticle,
): PublicArticleSummaryDto => ({
  id: article.id,
  title: article.title,
  slug: article.slug,
  excerpt: article.excerpt,
  publishedAt: article.publishedAt,
  updatedAt: article.updatedAt,
  featuredImage: article.featuredImage,
  authors: article.authors.map((entry) => {
    const profile = entry.user.authorProfile;
    const isPubliclyLinkable =
      Boolean(profile?.isActive) && entry.user.status === "ACTIVE";

    return {
      id: entry.user.id,
      name: profile?.displayName ?? entry.user.name,
      slug: isPubliclyLinkable ? profile!.slug : null,
      role: entry.role,
      position: entry.position,
    };
  }),
  categories: article.categories.map((entry) => ({
    id: entry.category.id,
    name: entry.category.name,
    slug: entry.category.slug,
    isPrimary: entry.isPrimary,
  })),
  tags: article.tags.map((entry) => ({
    id: entry.tag.id,
    name: entry.tag.name,
    slug: entry.tag.slug,
  })),
});

// ============================================
// PUBLIC SERVICES
// ============================================

export const getPublicAuthors = async (query: PublicAuthorQueryInput) => {
  const now = new Date();
  const where: Prisma.AuthorProfileWhereInput = {
    isActive: true,
    user: {
      status: "ACTIVE",
    },
    ...buildSearchFilter(query.search),
  };

  const skip = (query.page - 1) * query.limit;

  const [authors, total] = await Promise.all([
    findPublicAuthors(where, skip, query.limit, now),
    countAuthors(where),
  ]);

  return {
    authors: authors.map(toPublicAuthorSummaryDto),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
};

export const getPublicAuthorBySlug = async (slug: string) => {
  const now = new Date();
  const author = await findPublicAuthorBySlug(slug, now);

  if (!author) {
    throw new AppError("Author not found", 404);
  }

  return toPublicAuthorDetailDto(author);
};

export const getPublicAuthorArticles = async (
  slug: string,
  query: PublicAuthorArticlesQueryInput,
) => {
  const author = await findActiveAuthorUserIdBySlug(slug);

  if (!author) {
    throw new AppError("Author not found", 404);
  }

  const now = new Date();
  const skip = (query.page - 1) * query.limit;

  const [articles, total] = await findPublishedArticlesByAuthorUserId(
    author.userId,
    skip,
    query.limit,
    now,
  );

  return {
    articles: articles.map(toPublishedAuthorArticleDto),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
};

// ============================================
// ADMIN SERVICES
// ============================================

export const getAllAuthors = async (query: AuthorQueryInput) => {
  const now = new Date();
  const where: Prisma.AuthorProfileWhereInput = {
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(query.userId ? { userId: query.userId } : {}),
    ...buildSearchFilter(query.search),
  };

  const skip = (query.page - 1) * query.limit;

  const [authors, total] = await Promise.all([
    findAdminAuthors(where, skip, query.limit, now),
    countAuthors(where),
  ]);

  const publishedCounts = await countPublishedArticlesByUserIds(
    authors.map((author) => author.userId),
    now,
  );

  return {
    authors: authors.map((author) =>
      toAdminAuthorDto(author, publishedCounts.get(author.userId) ?? 0),
    ),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
};

export const getAuthorById = async (id: string) => {
  const now = new Date();
  const author = await findAdminAuthorById(id, now);

  if (!author) {
    throw new AppError("Author profile not found", 404);
  }

  const publishedCounts = await countPublishedArticlesByUserIds(
    [author.userId],
    now,
  );

  return toAdminAuthorDto(author, publishedCounts.get(author.userId) ?? 0);
};

export const createAuthor = async (input: CreateAuthorInput) => {
  const slug = resolveSlug(input.displayName, input.slug);

  const existingSlug = await findAuthorBySlug(slug);

  if (existingSlug) {
    throw new AppError("Author slug already exists", 409);
  }

  const createData: CreateAuthorRepoData = {
    userId: input.userId,
    displayName: input.displayName,
    slug,
    ...(input.bio !== undefined && { bio: input.bio }),
    ...(input.avatarImageId !== undefined && {
      avatarImageId: input.avatarImageId,
    }),
    ...(input.websiteUrl !== undefined && { websiteUrl: input.websiteUrl }),
    ...(input.socialLinks !== undefined && {
      socialLinks:
        input.socialLinks === null
          ? Prisma.DbNull
          : (input.socialLinks as Prisma.InputJsonValue),
    }),
  };

  const created = await createAuthorProfileRepository(createData);
  const publishedCounts = await countPublishedArticlesByUserIds(
    [created.userId],
    new Date(),
  );

  return toAdminAuthorDto(created, publishedCounts.get(created.userId) ?? 0);
};

export const updateAuthor = async (id: string, input: UpdateAuthorInput) => {
  const updateData: UpdateAuthorRepoData = {
    ...(input.displayName !== undefined && { displayName: input.displayName }),
    ...(input.slug !== undefined && { slug: input.slug }),
    ...(input.bio !== undefined && { bio: input.bio }),
    ...(input.avatarImageId !== undefined && {
      avatarImageId: input.avatarImageId,
    }),
    ...(input.websiteUrl !== undefined && { websiteUrl: input.websiteUrl }),
    ...(input.socialLinks !== undefined && {
      socialLinks:
        input.socialLinks === null
          ? Prisma.DbNull
          : (input.socialLinks as Prisma.InputJsonValue),
    }),
  };

  const updated = await updateAuthorProfileRepository(id, updateData);
  const publishedCounts = await countPublishedArticlesByUserIds(
    [updated.userId],
    new Date(),
  );

  return toAdminAuthorDto(updated, publishedCounts.get(updated.userId) ?? 0);
};

export const updateAuthorStatus = async (
  id: string,
  input: UpdateAuthorStatusInput,
) => {
  const updated = await updateAuthorProfileStatusRepository(id, input.isActive);
  const publishedCounts = await countPublishedArticlesByUserIds(
    [updated.userId],
    new Date(),
  );

  return toAdminAuthorDto(updated, publishedCounts.get(updated.userId) ?? 0);
};
