import type { Prisma } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { slugify } from "../../utils/content-validation.js";
import {
  archiveArticle as archiveArticleRepository,
  countArticleRevisions,
  countArticles,
  createArticle as createArticleRepository,
  findAdminArticleById,
  findAdminArticles,
  findArticleAccessMeta,
  findArticleBySlug,
  findArticleRevisionById,
  findArticleRevisions,
  findPublicArticleBySlug,
  findPublicArticles,
  restoreArticleRevision as restoreArticleRevisionRepository,
  transitionArticleStatus as transitionArticleStatusRepository,
  updateArticle as updateArticleRepository,
  type CreateArticleRepoData,
  type UpdateArticleRepoData,
} from "./article.repository.js";
import type {
  AdminArticleDetailDto,
  AdminArticleSummaryDto,
  ArticleAccessContext,
  ArticleRevisionDetailDto,
  ArticleRevisionSummaryDto,
  ArticleWorkflowAccessContext,
  PublicArticleDetailDto,
  PublicArticleSummaryDto,
} from "./article.types.js";
import type {
  ArticleQueryInput,
  CreateArticleInput,
  PublicArticleQueryInput,
  RestoreRevisionInput,
  RevisionQueryInput,
  TransitionArticleStatusInput,
  UpdateArticleInput,
} from "./article.validation.js";

const MAX_ARTICLE_SLUG_LENGTH = 300;
const WORDS_PER_MINUTE = 200;

const resolveSlug = (title: string, providedSlug?: string): string => {
  const candidate = providedSlug ?? slugify(title);

  if (!candidate) {
    throw new AppError(
      "Could not generate a valid slug from title. Please provide a slug explicitly.",
      400,
    );
  }

  if (candidate.length > MAX_ARTICLE_SLUG_LENGTH) {
    throw new AppError(
      `Slug cannot exceed ${MAX_ARTICLE_SLUG_LENGTH} characters`,
      400,
    );
  }

  return candidate;
};

const extractTextWords = (node: unknown): number => {
  if (!node || typeof node !== "object") {
    return 0;
  }

  const record = node as { text?: unknown; content?: unknown };
  let count = 0;

  if (typeof record.text === "string") {
    const trimmed = record.text.trim();
    if (trimmed.length > 0) {
      count += trimmed.split(/\s+/).length;
    }
  }

  if (Array.isArray(record.content)) {
    for (const child of record.content) {
      count += extractTextWords(child);
    }
  }

  return count;
};

const calculateReadingTimeMinutes = (content: unknown): number => {
  const wordCount = extractTextWords(content);

  if (wordCount === 0) {
    return 0;
  }

  return Math.max(1, Math.ceil(wordCount / WORDS_PER_MINUTE));
};

type RawPublicArticleSummary = Awaited<
  ReturnType<typeof findPublicArticles>
>[number];

type RawPublicArticleDetail = NonNullable<
  Awaited<ReturnType<typeof findPublicArticleBySlug>>
>;

type RawAdminArticleSummary = Awaited<
  ReturnType<typeof findAdminArticles>
>[number];

type RawAdminArticleDetail = NonNullable<
  Awaited<ReturnType<typeof findAdminArticleById>>
>;

const toPublicArticleSummaryDto = (
  article: RawPublicArticleSummary,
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

const toPublicArticleDetailDto = (
  article: RawPublicArticleDetail,
): PublicArticleDetailDto => ({
  ...toPublicArticleSummaryDto(article),
  content: article.content,
  readingTimeMinutes: calculateReadingTimeMinutes(article.content),
  seoTitle: article.seoTitle,
  seoDescription: article.seoDescription,
  canonicalUrl: article.canonicalUrl,
  noIndex: article.noIndex,
  noFollow: article.noFollow,
  ogTitle: article.ogTitle,
  ogDescription: article.ogDescription,
  ogImageUrl: article.ogImageUrl,
  twitterTitle: article.twitterTitle,
  twitterDescription: article.twitterDescription,
  twitterImageUrl: article.twitterImageUrl,
});

const toAdminArticleSummaryDto = (
  article: RawAdminArticleSummary,
): AdminArticleSummaryDto => ({
  id: article.id,
  title: article.title,
  slug: article.slug,
  excerpt: article.excerpt,
  status: article.status,
  scheduledAt: article.scheduledAt,
  publishedAt: article.publishedAt,
  archivedAt: article.archivedAt,
  createdAt: article.createdAt,
  updatedAt: article.updatedAt,
  featuredImage: article.featuredImage,
  createdBy: article.createdBy,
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
  revisionCount: article._count.revisions,
});

const toAdminArticleDetailDto = (
  article: RawAdminArticleDetail,
): AdminArticleDetailDto => ({
  ...toAdminArticleSummaryDto(article),
  content: article.content,
  contentHtml: article.contentHtml,
  updatedBy: article.updatedBy,
  reviewedBy: article.reviewedBy,
  reviewedAt: article.reviewedAt,
  publishedBy: article.publishedBy,
  seoTitle: article.seoTitle,
  seoDescription: article.seoDescription,
  canonicalUrl: article.canonicalUrl,
  noIndex: article.noIndex,
  noFollow: article.noFollow,
  ogTitle: article.ogTitle,
  ogDescription: article.ogDescription,
  ogImageUrl: article.ogImageUrl,
  twitterTitle: article.twitterTitle,
  twitterDescription: article.twitterDescription,
  twitterImageUrl: article.twitterImageUrl,
});

const buildPublicOrderBy = (
  sort: PublicArticleQueryInput["sort"],
): Prisma.ArticleOrderByWithRelationInput[] => {
  switch (sort) {
    case "oldest":
      return [{ publishedAt: "asc" }, { id: "asc" }];
    case "title_asc":
      return [{ title: "asc" }, { publishedAt: "desc" }];
    case "title_desc":
      return [{ title: "desc" }, { publishedAt: "desc" }];
    case "latest":
    default:
      return [{ publishedAt: "desc" }, { id: "desc" }];
  }
};

const buildAdminOrderBy = (
  sort: ArticleQueryInput["sort"],
): Prisma.ArticleOrderByWithRelationInput[] => {
  switch (sort) {
    case "created_desc":
      return [{ createdAt: "desc" }, { id: "desc" }];
    case "published_desc":
      return [{ publishedAt: "desc" }, { updatedAt: "desc" }];
    case "title_asc":
      return [{ title: "asc" }, { updatedAt: "desc" }];
    case "updated_desc":
    default:
      return [{ updatedAt: "desc" }, { id: "desc" }];
  }
};

// ============================================
// PUBLIC READ SERVICES
// ============================================

export const getPublicArticles = async (query: PublicArticleQueryInput) => {
  const now = new Date();
  const where: Prisma.ArticleWhereInput = {
    status: "PUBLISHED",
    publishedAt: { lte: now },
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: "insensitive" } },
            { excerpt: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(query.categorySlug
      ? {
          categories: {
            some: {
              category: {
                slug: query.categorySlug,
                isActive: true,
              },
            },
          },
        }
      : {}),
    ...(query.tagSlug
      ? {
          tags: {
            some: {
              tag: {
                slug: query.tagSlug,
              },
            },
          },
        }
      : {}),
    ...(query.authorId
      ? {
          authors: {
            some: {
              userId: query.authorId,
            },
          },
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [articles, total] = await Promise.all([
    findPublicArticles(where, skip, query.limit, buildPublicOrderBy(query.sort)),
    countArticles(where),
  ]);

  return {
    articles: articles.map(toPublicArticleSummaryDto),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
};

export const getPublicArticleBySlug = async (slug: string) => {
  const now = new Date();
  const article = await findPublicArticleBySlug(slug, now);

  if (!article) {
    throw new AppError("Article not found", 404);
  }

  return toPublicArticleDetailDto(article);
};

// ============================================
// ADMIN SERVICES
// ============================================

export const getAllArticles = async (
  query: ArticleQueryInput,
  access: ArticleAccessContext,
) => {
  const andConditions: Prisma.ArticleWhereInput[] = [];

  // Users without article.publish may only see articles they created or co-author
  if (!access.canPublish) {
    andConditions.push({
      OR: [
        { createdById: access.requesterId },
        { authors: { some: { userId: access.requesterId } } },
      ],
    });
  }

  if (query.search) {
    andConditions.push({
      OR: [
        { title: { contains: query.search, mode: "insensitive" } },
        { slug: { contains: query.search, mode: "insensitive" } },
        { excerpt: { contains: query.search, mode: "insensitive" } },
      ],
    });
  }

  if (query.status) {
    andConditions.push({ status: query.status });
  }

  if (query.categoryId) {
    andConditions.push({
      categories: { some: { categoryId: query.categoryId } },
    });
  }

  if (query.tagId) {
    andConditions.push({
      tags: { some: { tagId: query.tagId } },
    });
  }

  if (query.authorId) {
    andConditions.push({
      authors: { some: { userId: query.authorId } },
    });
  }

  if (query.createdById) {
    andConditions.push({ createdById: query.createdById });
  }

  if (query.dateFrom || query.dateTo) {
    andConditions.push({
      createdAt: {
        ...(query.dateFrom ? { gte: query.dateFrom } : {}),
        ...(query.dateTo ? { lte: query.dateTo } : {}),
      },
    });
  }

  const where: Prisma.ArticleWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const skip = (query.page - 1) * query.limit;

  const [articles, total] = await Promise.all([
    findAdminArticles(where, skip, query.limit, buildAdminOrderBy(query.sort)),
    countArticles(where),
  ]);

  return {
    articles: articles.map(toAdminArticleSummaryDto),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
};

export const getArticleById = async (
  id: string,
  access: ArticleAccessContext,
) => {
  const article = await findAdminArticleById(id);

  if (!article) {
    throw new AppError("Article not found", 404);
  }

  if (!access.canPublish) {
    const isCreator = article.createdById === access.requesterId;
    const isAuthor = article.authors.some(
      (entry) => entry.user.id === access.requesterId,
    );

    if (!isCreator && !isAuthor) {
      throw new AppError(
        "You do not have permission to view this article",
        403,
      );
    }
  }

  return toAdminArticleDetailDto(article);
};

export const createArticle = async (
  input: CreateArticleInput,
  access: ArticleAccessContext,
) => {
  const slug = resolveSlug(input.title, input.slug);

  const existingSlug = await findArticleBySlug(slug);

  if (existingSlug) {
    throw new AppError("Article slug already exists", 409);
  }

  const authors =
    input.authors ??
    [{ userId: access.requesterId, role: "PRIMARY" as const, position: 0 }];

  const createData: CreateArticleRepoData = {
    title: input.title,
    slug,
    content: input.content as Prisma.InputJsonValue,
    authors,
    categories: input.categories ?? [],
    tagIds: input.tagIds ?? [],
    createdById: access.requesterId,
    ...(input.excerpt !== undefined && { excerpt: input.excerpt }),
    ...(input.featuredImageId !== undefined && {
      featuredImageId: input.featuredImageId,
    }),
    ...(input.changeSummary !== undefined && {
      changeSummary: input.changeSummary,
    }),
    ...(input.seoTitle !== undefined && { seoTitle: input.seoTitle }),
    ...(input.seoDescription !== undefined && {
      seoDescription: input.seoDescription,
    }),
    ...(input.canonicalUrl !== undefined && {
      canonicalUrl: input.canonicalUrl,
    }),
    ...(input.noIndex !== undefined && { noIndex: input.noIndex }),
    ...(input.noFollow !== undefined && { noFollow: input.noFollow }),
    ...(input.ogTitle !== undefined && { ogTitle: input.ogTitle }),
    ...(input.ogDescription !== undefined && {
      ogDescription: input.ogDescription,
    }),
    ...(input.ogImageUrl !== undefined && { ogImageUrl: input.ogImageUrl }),
    ...(input.twitterTitle !== undefined && {
      twitterTitle: input.twitterTitle,
    }),
    ...(input.twitterDescription !== undefined && {
      twitterDescription: input.twitterDescription,
    }),
    ...(input.twitterImageUrl !== undefined && {
      twitterImageUrl: input.twitterImageUrl,
    }),
  };

  const created = await createArticleRepository(createData);

  return toAdminArticleDetailDto(created);
};

export const updateArticle = async (
  id: string,
  input: UpdateArticleInput,
  access: ArticleAccessContext,
) => {
  // Preserve existing slug when title changes without an explicit slug
  const updateData: UpdateArticleRepoData = {
    ...(input.title !== undefined && { title: input.title }),
    ...(input.slug !== undefined && { slug: input.slug }),
    ...(input.excerpt !== undefined && { excerpt: input.excerpt }),
    ...(input.content !== undefined && {
      content: input.content as Prisma.InputJsonValue,
    }),
    ...(input.featuredImageId !== undefined && {
      featuredImageId: input.featuredImageId,
    }),
    ...(input.authors !== undefined && { authors: input.authors }),
    ...(input.categories !== undefined && { categories: input.categories }),
    ...(input.tagIds !== undefined && { tagIds: input.tagIds }),
    ...(input.expectedUpdatedAt !== undefined && {
      expectedUpdatedAt: new Date(input.expectedUpdatedAt),
    }),
    ...(input.changeSummary !== undefined && {
      changeSummary: input.changeSummary,
    }),
    ...(input.seoTitle !== undefined && { seoTitle: input.seoTitle }),
    ...(input.seoDescription !== undefined && {
      seoDescription: input.seoDescription,
    }),
    ...(input.canonicalUrl !== undefined && {
      canonicalUrl: input.canonicalUrl,
    }),
    ...(input.noIndex !== undefined && { noIndex: input.noIndex }),
    ...(input.noFollow !== undefined && { noFollow: input.noFollow }),
    ...(input.ogTitle !== undefined && { ogTitle: input.ogTitle }),
    ...(input.ogDescription !== undefined && {
      ogDescription: input.ogDescription,
    }),
    ...(input.ogImageUrl !== undefined && { ogImageUrl: input.ogImageUrl }),
    ...(input.twitterTitle !== undefined && {
      twitterTitle: input.twitterTitle,
    }),
    ...(input.twitterDescription !== undefined && {
      twitterDescription: input.twitterDescription,
    }),
    ...(input.twitterImageUrl !== undefined && {
      twitterImageUrl: input.twitterImageUrl,
    }),
  };

  const updated = await updateArticleRepository(id, updateData, access);

  return toAdminArticleDetailDto(updated);
};

export const archiveArticle = async (
  id: string,
  access: ArticleAccessContext,
) => {
  return archiveArticleRepository(id, access);
};

// ============================================
// WORKFLOW & REVISION SERVICES
// ============================================

const assertCanViewArticleMeta = async (
  articleId: string,
  access: ArticleAccessContext,
) => {
  const article = await findArticleAccessMeta(articleId);

  if (!article) {
    throw new AppError("Article not found", 404);
  }

  if (!access.canPublish) {
    const isCreator = article.createdById === access.requesterId;
    const isAuthor = article.authors.some(
      (entry) => entry.userId === access.requesterId,
    );

    if (!isCreator && !isAuthor) {
      throw new AppError(
        "You do not have permission to view revisions for this article",
        403,
      );
    }
  }
};

export const transitionArticleStatus = async (
  id: string,
  input: TransitionArticleStatusInput,
  access: ArticleWorkflowAccessContext,
) => {
  const updated = await transitionArticleStatusRepository(
    id,
    {
      status: input.status,
      ...(input.scheduledAt !== undefined && {
        scheduledAt: new Date(input.scheduledAt),
      }),
      ...(input.expectedUpdatedAt !== undefined && {
        expectedUpdatedAt: new Date(input.expectedUpdatedAt),
      }),
    },
    access,
  );

  return toAdminArticleDetailDto(updated);
};

export const getArticleRevisions = async (
  articleId: string,
  query: RevisionQueryInput,
  access: ArticleAccessContext,
): Promise<{
  revisions: ArticleRevisionSummaryDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> => {
  await assertCanViewArticleMeta(articleId, access);

  const skip = (query.page - 1) * query.limit;

  const [revisions, total] = await Promise.all([
    findArticleRevisions(articleId, skip, query.limit),
    countArticleRevisions(articleId),
  ]);

  return {
    revisions,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
};

export const getArticleRevisionById = async (
  articleId: string,
  revisionId: string,
  access: ArticleAccessContext,
): Promise<ArticleRevisionDetailDto> => {
  await assertCanViewArticleMeta(articleId, access);

  const revision = await findArticleRevisionById(articleId, revisionId);

  if (!revision) {
    throw new AppError("Article revision not found", 404);
  }

  return revision;
};

export const restoreArticleRevision = async (
  articleId: string,
  revisionId: string,
  input: RestoreRevisionInput,
  access: ArticleAccessContext,
) => {
  const restored = await restoreArticleRevisionRepository(
    articleId,
    revisionId,
    {
      ...(input.expectedUpdatedAt !== undefined && {
        expectedUpdatedAt: new Date(input.expectedUpdatedAt),
      }),
      ...(input.changeSummary !== undefined && {
        changeSummary: input.changeSummary,
      }),
    },
    access,
  );

  return toAdminArticleDetailDto(restored);
};
