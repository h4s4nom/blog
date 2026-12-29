import { prisma } from "../../config/database.js";
import type { ArticleStatus, Prisma } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import {
  ARTICLE_ALLOWED_TRANSITIONS,
  NON_PUBLISHER_EDITABLE_STATUSES,
  type ArticleAccessContext,
  type ArticleAuthorInput,
  type ArticleCategoryInput,
  type ArticleWorkflowAccessContext,
} from "./article.types.js";
import {
  hasMeaningfulTiptapContent,
  tiptapDocumentSchema,
} from "./article.validation.js";

// ============================================
// EXPLICIT SELECT PROJECTIONS
// Never select searchVector, passwordHash, or unneeded emails.
// ============================================

const featuredImageSelect = {
  id: true,
  secureUrl: true,
  altText: true,
  caption: true,
  width: true,
  height: true,
} satisfies Prisma.MediaAssetSelect;

const articleAuthorsSelect = {
  orderBy: [{ position: "asc" as const }, { assignedAt: "asc" as const }],
  select: {
    role: true,
    position: true,
    user: {
      select: {
        id: true,
        name: true,
        status: true,
        authorProfile: {
          select: {
            displayName: true,
            slug: true,
            isActive: true,
          },
        },
      },
    },
  },
} satisfies Prisma.Article$authorsArgs;

const articleCategoriesSelect = {
  orderBy: [{ isPrimary: "desc" as const }, { assignedAt: "asc" as const }],
  select: {
    isPrimary: true,
    category: {
      select: {
        id: true,
        name: true,
        slug: true,
      },
    },
  },
} satisfies Prisma.Article$categoriesArgs;

const articleTagsSelect = {
  orderBy: { assignedAt: "asc" as const },
  select: {
    tag: {
      select: {
        id: true,
        name: true,
        slug: true,
      },
    },
  },
} satisfies Prisma.Article$tagsArgs;

const publicArticleSummarySelect = {
  id: true,
  title: true,
  slug: true,
  excerpt: true,
  publishedAt: true,
  updatedAt: true,
  featuredImage: { select: featuredImageSelect },
  authors: articleAuthorsSelect,
  categories: {
    where: {
      category: {
        isActive: true,
      },
    },
    ...articleCategoriesSelect,
  },
  tags: articleTagsSelect,
} satisfies Prisma.ArticleSelect;

const publicArticleDetailSelect = {
  ...publicArticleSummarySelect,
  content: true,
  seoTitle: true,
  seoDescription: true,
  canonicalUrl: true,
  noIndex: true,
  noFollow: true,
  ogTitle: true,
  ogDescription: true,
  ogImageUrl: true,
  twitterTitle: true,
  twitterDescription: true,
  twitterImageUrl: true,
} satisfies Prisma.ArticleSelect;

const adminUserRefSelect = {
  id: true,
  name: true,
} satisfies Prisma.UserSelect;

const adminArticleSummarySelect = {
  id: true,
  title: true,
  slug: true,
  excerpt: true,
  status: true,
  scheduledAt: true,
  publishedAt: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  createdById: true,
  featuredImage: { select: featuredImageSelect },
  createdBy: { select: adminUserRefSelect },
  authors: articleAuthorsSelect,
  categories: articleCategoriesSelect,
  tags: articleTagsSelect,
  _count: {
    select: {
      revisions: true,
    },
  },
} satisfies Prisma.ArticleSelect;

const adminArticleDetailSelect = {
  ...adminArticleSummarySelect,
  content: true,
  contentHtml: true,
  updatedBy: { select: adminUserRefSelect },
  reviewedBy: { select: adminUserRefSelect },
  reviewedAt: true,
  publishedBy: { select: adminUserRefSelect },
  seoTitle: true,
  seoDescription: true,
  canonicalUrl: true,
  noIndex: true,
  noFollow: true,
  ogTitle: true,
  ogDescription: true,
  ogImageUrl: true,
  twitterTitle: true,
  twitterDescription: true,
  twitterImageUrl: true,
} satisfies Prisma.ArticleSelect;

// ============================================
// VALIDATION HELPERS (TX-AWARE)
// ============================================

const assertActiveAuthorsExistTx = async (
  tx: Prisma.TransactionClient,
  authors: ArticleAuthorInput[],
) => {
  const userIds = authors.map((author) => author.userId);
  const foundUsers = await tx.user.findMany({
    where: {
      id: { in: userIds },
      status: "ACTIVE",
    },
    select: { id: true },
  });

  if (foundUsers.length !== userIds.length) {
    throw new AppError(
      "One or more author user IDs do not exist or are not ACTIVE",
      400,
    );
  }
};

const assertCategoriesExistTx = async (
  tx: Prisma.TransactionClient,
  categories: ArticleCategoryInput[],
) => {
  if (categories.length === 0) {
    return;
  }

  const categoryIds = categories.map((category) => category.categoryId);
  const foundCategories = await tx.category.findMany({
    where: {
      id: { in: categoryIds },
    },
    select: { id: true },
  });

  if (foundCategories.length !== categoryIds.length) {
    throw new AppError("One or more category IDs are invalid", 400);
  }
};

const assertTagsExistTx = async (
  tx: Prisma.TransactionClient,
  tagIds: string[],
) => {
  if (tagIds.length === 0) {
    return;
  }

  const foundTags = await tx.tag.findMany({
    where: {
      id: { in: tagIds },
    },
    select: { id: true },
  });

  if (foundTags.length !== tagIds.length) {
    throw new AppError("One or more tag IDs are invalid", 400);
  }
};

const assertFeaturedImageReadyTx = async (
  tx: Prisma.TransactionClient,
  mediaId: string,
) => {
  const media = await tx.mediaAsset.findUnique({
    where: { id: mediaId },
    select: { id: true, status: true, resourceType: true },
  });

  if (!media || media.status !== "READY" || media.resourceType !== "IMAGE") {
    throw new AppError(
      "Featured image must be an existing READY image media asset",
      400,
    );
  }
};

// Serialize against concurrent category deactivation (isActive = false) during publish/update
const assertActivePrimaryCategoryTx = async (
  tx: Prisma.TransactionClient,
  categoryId: string,
) => {
  const rows = await tx.$queryRaw<Array<{ id: string; isActive: boolean }>>`
    SELECT "id", "isActive"
    FROM "categories"
    WHERE "id" = ${categoryId}::uuid
    FOR SHARE
  `;

  const category = rows[0];

  if (!category) {
    throw new AppError("Primary category not found", 400);
  }

  if (!category.isActive) {
    throw new AppError(
      "Primary category must be active for published or scheduled articles",
      400,
    );
  }
};

const assertPublishReadinessTx = async (
  tx: Prisma.TransactionClient,
  locked: LockedArticleRow,
  targetStatus: "SCHEDULED" | "PUBLISHED",
  scheduledAt: Date | undefined,
  now: Date,
) => {
  if (!locked.title.trim()) {
    throw new AppError("Article title is required before publishing", 400);
  }

  if (!locked.slug.trim()) {
    throw new AppError("Article slug is required before publishing", 400);
  }

  if (!hasMeaningfulTiptapContent(locked.content)) {
    throw new AppError(
      "Article must contain meaningful valid content before publishing or scheduling",
      400,
    );
  }

  const authors = await tx.articleAuthor.findMany({
    where: { articleId: locked.id },
    select: {
      role: true,
      user: {
        select: {
          status: true,
        },
      },
    },
  });

  const primaryAuthors = authors.filter((entry) => entry.role === "PRIMARY");

  if (primaryAuthors.length !== 1) {
    throw new AppError(
      "Article must have exactly one PRIMARY author before publishing or scheduling",
      400,
    );
  }

  if (primaryAuthors[0]?.user.status !== "ACTIVE") {
    throw new AppError(
      "The PRIMARY author must be an ACTIVE user before publishing or scheduling",
      400,
    );
  }

  const categories = await tx.articleCategory.findMany({
    where: { articleId: locked.id },
    select: {
      categoryId: true,
      isPrimary: true,
    },
  });

  const primaryCategories = categories.filter((entry) => entry.isPrimary);

  if (primaryCategories.length !== 1) {
    throw new AppError(
      "Article must have exactly one primary category before publishing or scheduling",
      400,
    );
  }

  await assertActivePrimaryCategoryTx(tx, primaryCategories[0]!.categoryId);

  if (locked.featuredImageId) {
    await assertFeaturedImageReadyTx(tx, locked.featuredImageId);
  }

  if (targetStatus === "SCHEDULED") {
    if (!scheduledAt) {
      throw new AppError(
        "scheduledAt is required when scheduling an article",
        400,
      );
    }

    if (scheduledAt <= now) {
      throw new AppError("scheduledAt must be a future timestamp", 400);
    }
  }
};

const hasWorkflowPermission = (
  access: ArticleWorkflowAccessContext,
  allowedPermissions: ReadonlyArray<"article.update" | "article.publish" | "article.delete">,
): boolean => {
  return allowedPermissions.some((permission) => {
    switch (permission) {
      case "article.publish":
        return access.canPublish;
      case "article.update":
        return access.canUpdate;
      case "article.delete":
        return access.canDelete;
    }
  });
};

const isOwnerOrAssignedAuthor = async (
  tx: Prisma.TransactionClient,
  articleId: string,
  createdById: string,
  requesterId: string,
): Promise<boolean> => {
  if (createdById === requesterId) {
    return true;
  }

  const assignment = await tx.articleAuthor.findUnique({
    where: {
      articleId_userId: {
        articleId,
        userId: requesterId,
      },
    },
    select: { id: true },
  });

  return assignment !== null;
};

type LockedArticleRow = {
  id: string;
  status: ArticleStatus;
  updatedAt: Date;
  createdById: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: Prisma.JsonValue;
  featuredImageId: string | null;
};

const lockArticleRowTx = async (
  tx: Prisma.TransactionClient,
  articleId: string,
): Promise<LockedArticleRow> => {
  const rows = await tx.$queryRaw<LockedArticleRow[]>`
    SELECT "id", "status", "updatedAt", "createdById", "title", "slug", "excerpt", "content", "featuredImageId"
    FROM "articles"
    WHERE "id" = ${articleId}::uuid
    FOR UPDATE
  `;

  const locked = rows[0];

  if (!locked) {
    throw new AppError("Article not found", 404);
  }

  return locked;
};

const appendRevisionTx = async (
  tx: Prisma.TransactionClient,
  data: {
    articleId: string;
    title: string;
    slug: string;
    excerpt: string | null;
    content: Prisma.InputJsonValue;
    contentHtml: string | null;
    changeSummary?: string;
    createdById: string;
  },
) => {
  const aggregate = await tx.articleRevision.aggregate({
    where: { articleId: data.articleId },
    _max: { version: true },
  });

  const nextVersion = (aggregate._max.version ?? 0) + 1;

  await tx.articleRevision.create({
    data: {
      articleId: data.articleId,
      version: nextVersion,
      title: data.title,
      slug: data.slug,
      excerpt: data.excerpt,
      content: data.content,
      contentHtml: data.contentHtml,
      changeSummary: data.changeSummary ?? null,
      createdById: data.createdById,
    },
  });
};

// ============================================
// READ QUERIES
// ============================================

export const findPublicArticles = (
  where: Prisma.ArticleWhereInput,
  skip: number,
  take: number,
  orderBy: Prisma.ArticleOrderByWithRelationInput[],
) => {
  return prisma.article.findMany({
    where,
    skip,
    take,
    orderBy,
    select: publicArticleSummarySelect,
  });
};

export const findPublicArticleBySlug = (slug: string, now: Date) => {
  return prisma.article.findFirst({
    where: {
      slug,
      status: "PUBLISHED",
      publishedAt: { lte: now },
    },
    select: publicArticleDetailSelect,
  });
};

export const findAdminArticles = (
  where: Prisma.ArticleWhereInput,
  skip: number,
  take: number,
  orderBy: Prisma.ArticleOrderByWithRelationInput[],
) => {
  return prisma.article.findMany({
    where,
    skip,
    take,
    orderBy,
    select: adminArticleSummarySelect,
  });
};

export const countArticles = (where: Prisma.ArticleWhereInput) => {
  return prisma.article.count({ where });
};

export const findAdminArticleById = (id: string) => {
  return prisma.article.findUnique({
    where: { id },
    select: adminArticleDetailSelect,
  });
};

export const findArticleBySlug = (slug: string) => {
  return prisma.article.findUnique({
    where: { slug },
    select: { id: true, slug: true },
  });
};

// ============================================
// WRITE OPERATIONS (TRANSACTIONAL)
// ============================================

export type ArticleSeoFieldsData = {
  seoTitle?: string | null;
  seoDescription?: string | null;
  canonicalUrl?: string | null;
  noIndex?: boolean;
  noFollow?: boolean;
  ogTitle?: string | null;
  ogDescription?: string | null;
  ogImageUrl?: string | null;
  twitterTitle?: string | null;
  twitterDescription?: string | null;
  twitterImageUrl?: string | null;
};

export type CreateArticleRepoData = ArticleSeoFieldsData & {
  title: string;
  slug: string;
  excerpt?: string | null;
  content: Prisma.InputJsonValue;
  featuredImageId?: string | null;
  authors: ArticleAuthorInput[];
  categories: ArticleCategoryInput[];
  tagIds: string[];
  changeSummary?: string;
  createdById: string;
};

export const createArticle = (data: CreateArticleRepoData) => {
  return prisma.$transaction(async (tx) => {
    await assertActiveAuthorsExistTx(tx, data.authors);
    await assertCategoriesExistTx(tx, data.categories);
    await assertTagsExistTx(tx, data.tagIds);

    if (data.featuredImageId) {
      await assertFeaturedImageReadyTx(tx, data.featuredImageId);
    }

    const created = await tx.article.create({
      data: {
        title: data.title,
        slug: data.slug,
        excerpt: data.excerpt ?? null,
        content: data.content,
        contentHtml: null,
        status: "DRAFT",
        createdById: data.createdById,
        featuredImageId: data.featuredImageId ?? null,
        ...(data.seoTitle !== undefined && { seoTitle: data.seoTitle }),
        ...(data.seoDescription !== undefined && {
          seoDescription: data.seoDescription,
        }),
        ...(data.canonicalUrl !== undefined && {
          canonicalUrl: data.canonicalUrl,
        }),
        ...(data.noIndex !== undefined && { noIndex: data.noIndex }),
        ...(data.noFollow !== undefined && { noFollow: data.noFollow }),
        ...(data.ogTitle !== undefined && { ogTitle: data.ogTitle }),
        ...(data.ogDescription !== undefined && {
          ogDescription: data.ogDescription,
        }),
        ...(data.ogImageUrl !== undefined && { ogImageUrl: data.ogImageUrl }),
        ...(data.twitterTitle !== undefined && {
          twitterTitle: data.twitterTitle,
        }),
        ...(data.twitterDescription !== undefined && {
          twitterDescription: data.twitterDescription,
        }),
        ...(data.twitterImageUrl !== undefined && {
          twitterImageUrl: data.twitterImageUrl,
        }),
        authors: {
          create: data.authors.map((author) => ({
            userId: author.userId,
            role: author.role,
            position: author.position,
          })),
        },
        ...(data.categories.length > 0 && {
          categories: {
            create: data.categories.map((category) => ({
              categoryId: category.categoryId,
              isPrimary: category.isPrimary,
            })),
          },
        }),
        ...(data.tagIds.length > 0 && {
          tags: {
            create: data.tagIds.map((tagId) => ({
              tagId,
            })),
          },
        }),
      },
      select: { id: true },
    });

    await appendRevisionTx(tx, {
      articleId: created.id,
      title: data.title,
      slug: data.slug,
      excerpt: data.excerpt ?? null,
      content: data.content,
      contentHtml: null,
      changeSummary: data.changeSummary ?? "Initial draft",
      createdById: data.createdById,
    });

    return tx.article.findUniqueOrThrow({
      where: { id: created.id },
      select: adminArticleDetailSelect,
    });
  });
};

export type UpdateArticleRepoData = ArticleSeoFieldsData & {
  title?: string;
  slug?: string;
  excerpt?: string | null;
  content?: Prisma.InputJsonValue;
  featuredImageId?: string | null;
  authors?: ArticleAuthorInput[];
  categories?: ArticleCategoryInput[];
  tagIds?: string[];
  expectedUpdatedAt?: Date;
  changeSummary?: string;
};

export const updateArticle = (
  id: string,
  data: UpdateArticleRepoData,
  access: ArticleAccessContext,
) => {
  return prisma.$transaction(async (tx) => {
    const locked = await lockArticleRowTx(tx, id);

    if (!access.canPublish) {
      const hasAccess = await isOwnerOrAssignedAuthor(
        tx,
        id,
        locked.createdById,
        access.requesterId,
      );

      if (!hasAccess) {
        throw new AppError(
          "You do not have permission to update this article",
          403,
        );
      }

      if (!NON_PUBLISHER_EDITABLE_STATUSES.includes(locked.status)) {
        throw new AppError(
          "You cannot edit an article in its current status without publish permission",
          403,
        );
      }
    }

    if (
      data.expectedUpdatedAt &&
      data.expectedUpdatedAt.getTime() !== locked.updatedAt.getTime()
    ) {
      throw new AppError(
        "Article was modified by another user. Please refresh and try again.",
        409,
      );
    }

    if (data.slug !== undefined && data.slug !== locked.slug) {
      const existingWithSlug = await tx.article.findUnique({
        where: { slug: data.slug },
        select: { id: true },
      });

      if (existingWithSlug && existingWithSlug.id !== id) {
        throw new AppError("Article slug already exists", 409);
      }
    }

    if (data.categories !== undefined) {
      if (
        (locked.status === "PUBLISHED" || locked.status === "SCHEDULED") &&
        data.categories.length === 0
      ) {
        throw new AppError(
          "Published or scheduled articles must have exactly one primary category",
          400,
        );
      }

      await assertCategoriesExistTx(tx, data.categories);

      if (locked.status === "PUBLISHED" || locked.status === "SCHEDULED") {
        const primaryCategory = data.categories.find(
          (category) => category.isPrimary,
        );

        if (!primaryCategory) {
          throw new AppError(
            "Published or scheduled articles must have exactly one primary category",
            400,
          );
        }

        await assertActivePrimaryCategoryTx(tx, primaryCategory.categoryId);
      }
    }

    if (data.authors !== undefined) {
      await assertActiveAuthorsExistTx(tx, data.authors);
    }

    if (data.tagIds !== undefined) {
      await assertTagsExistTx(tx, data.tagIds);
    }

    if (data.featuredImageId) {
      await assertFeaturedImageReadyTx(tx, data.featuredImageId);
    }

    const articleUpdateData: Prisma.ArticleUncheckedUpdateInput = {
      updatedById: access.requesterId,
      ...(data.title !== undefined && { title: data.title }),
      ...(data.slug !== undefined && { slug: data.slug }),
      ...(data.excerpt !== undefined && { excerpt: data.excerpt }),
      ...(data.content !== undefined && {
        content: data.content,
        contentHtml: null,
      }),
      ...(data.featuredImageId !== undefined && {
        featuredImageId: data.featuredImageId,
      }),
      ...(data.seoTitle !== undefined && { seoTitle: data.seoTitle }),
      ...(data.seoDescription !== undefined && {
        seoDescription: data.seoDescription,
      }),
      ...(data.canonicalUrl !== undefined && {
        canonicalUrl: data.canonicalUrl,
      }),
      ...(data.noIndex !== undefined && { noIndex: data.noIndex }),
      ...(data.noFollow !== undefined && { noFollow: data.noFollow }),
      ...(data.ogTitle !== undefined && { ogTitle: data.ogTitle }),
      ...(data.ogDescription !== undefined && {
        ogDescription: data.ogDescription,
      }),
      ...(data.ogImageUrl !== undefined && { ogImageUrl: data.ogImageUrl }),
      ...(data.twitterTitle !== undefined && {
        twitterTitle: data.twitterTitle,
      }),
      ...(data.twitterDescription !== undefined && {
        twitterDescription: data.twitterDescription,
      }),
      ...(data.twitterImageUrl !== undefined && {
        twitterImageUrl: data.twitterImageUrl,
      }),
    };

    const updated = await tx.article.update({
      where: { id },
      data: articleUpdateData,
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        content: true,
      },
    });

    if (data.authors !== undefined) {
      await tx.articleAuthor.deleteMany({ where: { articleId: id } });
      await tx.articleAuthor.createMany({
        data: data.authors.map((author) => ({
          articleId: id,
          userId: author.userId,
          role: author.role,
          position: author.position,
        })),
      });
    }

    if (data.categories !== undefined) {
      await tx.articleCategory.deleteMany({ where: { articleId: id } });

      if (data.categories.length > 0) {
        await tx.articleCategory.createMany({
          data: data.categories.map((category) => ({
            articleId: id,
            categoryId: category.categoryId,
            isPrimary: category.isPrimary,
          })),
        });
      }
    }

    if (data.tagIds !== undefined) {
      await tx.articleTag.deleteMany({ where: { articleId: id } });

      if (data.tagIds.length > 0) {
        await tx.articleTag.createMany({
          data: data.tagIds.map((tagId) => ({
            articleId: id,
            tagId,
          })),
        });
      }
    }

    const contentChanged =
      data.title !== undefined ||
      data.slug !== undefined ||
      data.excerpt !== undefined ||
      data.content !== undefined;

    if (contentChanged) {
      await appendRevisionTx(tx, {
        articleId: id,
        title: updated.title,
        slug: updated.slug,
        excerpt: updated.excerpt,
        content: updated.content as Prisma.InputJsonValue,
        contentHtml: null,
        changeSummary: data.changeSummary,
        createdById: access.requesterId,
      });
    }

    return tx.article.findUniqueOrThrow({
      where: { id },
      select: adminArticleDetailSelect,
    });
  });
};

export const archiveArticle = (id: string, access: ArticleAccessContext) => {
  return prisma.$transaction(async (tx) => {
    const locked = await lockArticleRowTx(tx, id);

    if (!access.canPublish) {
      const hasAccess = await isOwnerOrAssignedAuthor(
        tx,
        id,
        locked.createdById,
        access.requesterId,
      );

      if (!hasAccess) {
        throw new AppError(
          "You do not have permission to archive this article",
          403,
        );
      }

      if (!NON_PUBLISHER_EDITABLE_STATUSES.includes(locked.status)) {
        throw new AppError(
          "You cannot archive an article in its current status without publish permission",
          403,
        );
      }
    }

    if (locked.status === "ARCHIVED") {
      throw new AppError("Article is already archived", 400);
    }

    return tx.article.update({
      where: { id },
      data: {
        status: "ARCHIVED",
        archivedAt: new Date(),
        scheduledAt: null,
        updatedById: access.requesterId,
      },
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        archivedAt: true,
        updatedAt: true,
      },
    });
  });
};

// ============================================
// WORKFLOW TRANSITIONS & REVISION OPERATIONS
// ============================================

const revisionSummarySelect = {
  id: true,
  articleId: true,
  version: true,
  title: true,
  slug: true,
  excerpt: true,
  changeSummary: true,
  createdAt: true,
  createdBy: { select: adminUserRefSelect },
} satisfies Prisma.ArticleRevisionSelect;

const revisionDetailSelect = {
  ...revisionSummarySelect,
  content: true,
  contentHtml: true,
} satisfies Prisma.ArticleRevisionSelect;

export const findArticleAccessMeta = (id: string) => {
  return prisma.article.findUnique({
    where: { id },
    select: {
      id: true,
      createdById: true,
      authors: {
        select: {
          userId: true,
        },
      },
    },
  });
};

export const findArticleRevisions = (
  articleId: string,
  skip: number,
  take: number,
) => {
  return prisma.articleRevision.findMany({
    where: { articleId },
    skip,
    take,
    orderBy: { version: "desc" },
    select: revisionSummarySelect,
  });
};

export const countArticleRevisions = (articleId: string) => {
  return prisma.articleRevision.count({
    where: { articleId },
  });
};

export const findArticleRevisionById = (
  articleId: string,
  revisionId: string,
) => {
  return prisma.articleRevision.findFirst({
    where: {
      id: revisionId,
      articleId,
    },
    select: revisionDetailSelect,
  });
};

// Note: SCHEDULED stores and validates a future scheduledAt timestamp.
// Automatic SCHEDULED -> PUBLISHED promotion requires a future background scheduler worker.
export const transitionArticleStatus = (
  id: string,
  data: {
    status: ArticleStatus;
    scheduledAt?: Date;
    expectedUpdatedAt?: Date;
  },
  access: ArticleWorkflowAccessContext,
) => {
  return prisma.$transaction(async (tx) => {
    const locked = await lockArticleRowTx(tx, id);

    if (locked.status === data.status) {
      throw new AppError(
        `Article is already in ${data.status} status`,
        400,
      );
    }

    const rule = ARTICLE_ALLOWED_TRANSITIONS[locked.status]?.[data.status];

    if (!rule) {
      throw new AppError(
        `Cannot transition article from ${locked.status} to ${data.status}`,
        400,
      );
    }

    if (!hasWorkflowPermission(access, rule.anyOfPermissions)) {
      throw new AppError(
        "You do not have permission to perform this status transition",
        403,
      );
    }

    if (rule.requireOwnershipWithoutPublish && !access.canPublish) {
      const hasAccess = await isOwnerOrAssignedAuthor(
        tx,
        id,
        locked.createdById,
        access.requesterId,
      );

      if (!hasAccess) {
        throw new AppError(
          "You do not have permission to transition this article",
          403,
        );
      }
    }

    if (
      data.expectedUpdatedAt &&
      data.expectedUpdatedAt.getTime() !== locked.updatedAt.getTime()
    ) {
      throw new AppError(
        "Article was modified by another user. Please refresh and try again.",
        409,
      );
    }

    if (data.status !== "SCHEDULED" && data.scheduledAt !== undefined) {
      throw new AppError(
        "scheduledAt can only be provided when transitioning to SCHEDULED status",
        400,
      );
    }

    const now = new Date();

    if (
      rule.requirePublishReadiness &&
      (data.status === "SCHEDULED" || data.status === "PUBLISHED")
    ) {
      await assertPublishReadinessTx(
        tx,
        locked,
        data.status,
        data.scheduledAt,
        now,
      );
    }

    const updateData: Prisma.ArticleUncheckedUpdateInput = {
      status: data.status,
      updatedById: access.requesterId,
      ...(data.status === "SCHEDULED" && { scheduledAt: data.scheduledAt }),
      ...(rule.clearScheduled && { scheduledAt: null }),
      ...(rule.setReviewed && {
        reviewedById: access.requesterId,
        reviewedAt: now,
      }),
      ...(rule.clearReviewed && {
        reviewedById: null,
        reviewedAt: null,
      }),
      ...(rule.setPublished && {
        publishedAt: now,
        publishedById: access.requesterId,
      }),
      ...(rule.clearPublished && {
        publishedAt: null,
        publishedById: null,
      }),
      ...(rule.setArchived && {
        archivedAt: now,
      }),
      ...(rule.clearArchived && {
        archivedAt: null,
      }),
    };

    return tx.article.update({
      where: { id },
      data: updateData,
      select: adminArticleDetailSelect,
    });
  });
};

export const restoreArticleRevision = (
  id: string,
  revisionId: string,
  data: {
    expectedUpdatedAt?: Date;
    changeSummary?: string;
  },
  access: ArticleAccessContext,
) => {
  return prisma.$transaction(async (tx) => {
    const locked = await lockArticleRowTx(tx, id);

    if (!access.canPublish) {
      const hasAccess = await isOwnerOrAssignedAuthor(
        tx,
        id,
        locked.createdById,
        access.requesterId,
      );

      if (!hasAccess) {
        throw new AppError(
          "You do not have permission to restore revisions for this article",
          403,
        );
      }
    }

    if (locked.status !== "DRAFT") {
      throw new AppError(
        "Revisions can only be restored while the article is in DRAFT status. Transition the article to DRAFT first.",
        400,
      );
    }

    if (
      data.expectedUpdatedAt &&
      data.expectedUpdatedAt.getTime() !== locked.updatedAt.getTime()
    ) {
      throw new AppError(
        "Article was modified by another user. Please refresh and try again.",
        409,
      );
    }

    const revision = await tx.articleRevision.findFirst({
      where: {
        id: revisionId,
        articleId: id,
      },
      select: {
        id: true,
        version: true,
        title: true,
        slug: true,
        excerpt: true,
        content: true,
      },
    });

    if (!revision) {
      throw new AppError("Article revision not found", 404);
    }

    const parsedContent = tiptapDocumentSchema.safeParse(revision.content);

    if (!parsedContent.success) {
      throw new AppError(
        "Cannot restore revision because its content is no longer valid",
        400,
      );
    }

    if (revision.slug !== locked.slug) {
      const existingWithSlug = await tx.article.findUnique({
        where: { slug: revision.slug },
        select: { id: true },
      });

      if (existingWithSlug && existingWithSlug.id !== id) {
        throw new AppError(
          "Cannot restore revision because its slug is already in use by another article",
          409,
        );
      }
    }

    const validatedContent = parsedContent.data as Prisma.InputJsonValue;

    const updated = await tx.article.update({
      where: { id },
      data: {
        title: revision.title,
        slug: revision.slug,
        excerpt: revision.excerpt,
        content: validatedContent,
        contentHtml: null,
        updatedById: access.requesterId,
      },
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        content: true,
      },
    });

    await appendRevisionTx(tx, {
      articleId: id,
      title: updated.title,
      slug: updated.slug,
      excerpt: updated.excerpt,
      content: updated.content as Prisma.InputJsonValue,
      contentHtml: null,
      changeSummary:
        data.changeSummary ?? `Restored from version ${revision.version}`,
      createdById: access.requesterId,
    });

    return tx.article.findUniqueOrThrow({
      where: { id },
      select: adminArticleDetailSelect,
    });
  });
};
