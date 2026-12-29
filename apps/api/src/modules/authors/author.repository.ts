import { prisma } from "../../config/database.js";
import type { Prisma, UserStatus } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";

// ============================================
// EXPLICIT SELECT PROJECTIONS
// Never select email, passwordHash, emailVerifiedAt, lastLoginAt, roles, or sessions.
// ============================================

const avatarImageSelect = {
  id: true,
  secureUrl: true,
  altText: true,
  caption: true,
  width: true,
  height: true,
} satisfies Prisma.MediaAssetSelect;

const userSeoSelect = {
  seoTitle: true,
  seoDescription: true,
  canonicalUrl: true,
  noIndex: true,
  noFollow: true,
  ogImageUrl: true,
} satisfies Prisma.UserSelect;

const publicAuthorSummarySelect = (now: Date) =>
  ({
    id: true,
    displayName: true,
    slug: true,
    bio: true,
    websiteUrl: true,
    socialLinks: true,
    avatarImage: { select: avatarImageSelect },
    user: {
      select: {
        _count: {
          select: {
            articleAuthors: {
              where: {
                article: {
                  status: "PUBLISHED",
                  publishedAt: { lte: now },
                },
              },
            },
          },
        },
      },
    },
  }) satisfies Prisma.AuthorProfileSelect;

const publicAuthorDetailSelect = (now: Date) =>
  ({
    id: true,
    displayName: true,
    slug: true,
    bio: true,
    websiteUrl: true,
    socialLinks: true,
    avatarImage: { select: avatarImageSelect },
    user: {
      select: {
        ...userSeoSelect,
        _count: {
          select: {
            articleAuthors: {
              where: {
                article: {
                  status: "PUBLISHED",
                  publishedAt: { lte: now },
                },
              },
            },
          },
        },
      },
    },
  }) satisfies Prisma.AuthorProfileSelect;

const adminAuthorSelect = (now: Date) =>
  ({
    id: true,
    userId: true,
    displayName: true,
    slug: true,
    bio: true,
    websiteUrl: true,
    socialLinks: true,
    isActive: true,
    createdAt: true,
    updatedAt: true,
    avatarImage: { select: avatarImageSelect },
    user: {
      select: {
        id: true,
        name: true,
        status: true,
        ...userSeoSelect,
        _count: {
          select: {
            articleAuthors: true,
          },
        },
      },
    },
  }) satisfies Prisma.AuthorProfileSelect;

const publishedAuthorArticleSelect = {
  id: true,
  title: true,
  slug: true,
  excerpt: true,
  publishedAt: true,
  updatedAt: true,
  featuredImage: { select: avatarImageSelect },
  authors: {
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
  },
  categories: {
    where: {
      category: {
        isActive: true,
      },
    },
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
  },
  tags: {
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
  },
} satisfies Prisma.ArticleSelect;

// ============================================
// VALIDATION HELPERS (TX-AWARE)
// ============================================

const assertAvatarImageReadyTx = async (
  tx: Prisma.TransactionClient,
  mediaId: string,
) => {
  const media = await tx.mediaAsset.findUnique({
    where: { id: mediaId },
    select: { id: true, status: true, resourceType: true },
  });

  if (!media || media.status !== "READY" || media.resourceType !== "IMAGE") {
    throw new AppError(
      "Avatar image must be an existing READY image media asset",
      400,
    );
  }
};

// ============================================
// READ QUERIES
// ============================================

export const findPublicAuthors = (
  where: Prisma.AuthorProfileWhereInput,
  skip: number,
  take: number,
  now: Date,
) => {
  return prisma.authorProfile.findMany({
    where,
    skip,
    take,
    orderBy: [{ displayName: "asc" }, { id: "asc" }],
    select: publicAuthorSummarySelect(now),
  });
};

export const countAuthors = (where: Prisma.AuthorProfileWhereInput) => {
  return prisma.authorProfile.count({ where });
};

export const findPublicAuthorBySlug = (slug: string, now: Date) => {
  return prisma.authorProfile.findFirst({
    where: {
      slug,
      isActive: true,
      user: {
        status: "ACTIVE",
      },
    },
    select: publicAuthorDetailSelect(now),
  });
};

export const findActiveAuthorUserIdBySlug = (slug: string) => {
  return prisma.authorProfile.findFirst({
    where: {
      slug,
      isActive: true,
      user: {
        status: "ACTIVE",
      },
    },
    select: {
      id: true,
      userId: true,
    },
  });
};

export const findPublishedArticlesByAuthorUserId = (
  userId: string,
  skip: number,
  take: number,
  now: Date,
) => {
  const where: Prisma.ArticleWhereInput = {
    status: "PUBLISHED",
    publishedAt: { lte: now },
    authors: {
      some: {
        userId,
      },
    },
  };

  return Promise.all([
    prisma.article.findMany({
      where,
      skip,
      take,
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      select: publishedAuthorArticleSelect,
    }),
    prisma.article.count({ where }),
  ]);
};

export const countPublishedArticlesByUserIds = async (
  userIds: string[],
  now: Date,
): Promise<Map<string, number>> => {
  const counts = new Map<string, number>();

  if (userIds.length === 0) {
    return counts;
  }

  const grouped = await prisma.articleAuthor.groupBy({
    by: ["userId"],
    where: {
      userId: { in: userIds },
      article: {
        status: "PUBLISHED",
        publishedAt: { lte: now },
      },
    },
    _count: {
      _all: true,
    },
  });

  for (const row of grouped) {
    counts.set(row.userId, row._count._all);
  }

  return counts;
};

export const findAdminAuthors = (
  where: Prisma.AuthorProfileWhereInput,
  skip: number,
  take: number,
  now: Date,
) => {
  return prisma.authorProfile.findMany({
    where,
    skip,
    take,
    orderBy: [{ displayName: "asc" }, { id: "asc" }],
    select: adminAuthorSelect(now),
  });
};

export const findAdminAuthorById = (id: string, now: Date) => {
  return prisma.authorProfile.findUnique({
    where: { id },
    select: adminAuthorSelect(now),
  });
};

export const findAuthorBySlug = (slug: string) => {
  return prisma.authorProfile.findUnique({
    where: { slug },
    select: { id: true, slug: true },
  });
};

// ============================================
// WRITE OPERATIONS (TRANSACTIONAL)
// ============================================

export type CreateAuthorRepoData = {
  userId: string;
  displayName: string;
  slug: string;
  bio?: string | null;
  avatarImageId?: string | null;
  websiteUrl?: string | null;
  socialLinks?: Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput;
};

export type UpdateAuthorRepoData = {
  displayName?: string;
  slug?: string;
  bio?: string | null;
  avatarImageId?: string | null;
  websiteUrl?: string | null;
  socialLinks?: Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput;
};

export const createAuthorProfile = (data: CreateAuthorRepoData) => {
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    // Serialize against concurrent user suspension/deactivation while creating an author profile
    const lockedUsers = await tx.$queryRaw<
      Array<{ id: string; status: UserStatus }>
    >`
      SELECT "id", "status"
      FROM "users"
      WHERE "id" = ${data.userId}::uuid
      FOR SHARE
    `;

    const user = lockedUsers[0];

    if (!user || user.status !== "ACTIVE") {
      throw new AppError(
        "Author profile can only be created for an existing ACTIVE user",
        400,
      );
    }

    const existingForUser = await tx.authorProfile.findUnique({
      where: { userId: data.userId },
      select: { id: true },
    });

    if (existingForUser) {
      throw new AppError("This user already has an author profile", 409);
    }

    const existingSlug = await tx.authorProfile.findUnique({
      where: { slug: data.slug },
      select: { id: true },
    });

    if (existingSlug) {
      throw new AppError("Author slug already exists", 409);
    }

    if (data.avatarImageId) {
      await assertAvatarImageReadyTx(tx, data.avatarImageId);
    }

    return tx.authorProfile.create({
      data: {
        userId: data.userId,
        displayName: data.displayName,
        slug: data.slug,
        isActive: true,
        ...(data.bio !== undefined && { bio: data.bio }),
        ...(data.avatarImageId !== undefined && {
          avatarImageId: data.avatarImageId,
        }),
        ...(data.websiteUrl !== undefined && { websiteUrl: data.websiteUrl }),
        ...(data.socialLinks !== undefined && { socialLinks: data.socialLinks }),
      },
      select: adminAuthorSelect(now),
    });
  });
};

export const updateAuthorProfile = (id: string, data: UpdateAuthorRepoData) => {
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const existing = await tx.authorProfile.findUnique({
      where: { id },
      select: { id: true, slug: true },
    });

    if (!existing) {
      throw new AppError("Author profile not found", 404);
    }

    if (data.slug !== undefined && data.slug !== existing.slug) {
      const existingSlug = await tx.authorProfile.findUnique({
        where: { slug: data.slug },
        select: { id: true },
      });

      if (existingSlug && existingSlug.id !== id) {
        throw new AppError("Author slug already exists", 409);
      }
    }

    if (data.avatarImageId) {
      await assertAvatarImageReadyTx(tx, data.avatarImageId);
    }

    return tx.authorProfile.update({
      where: { id },
      data: {
        ...(data.displayName !== undefined && { displayName: data.displayName }),
        ...(data.slug !== undefined && { slug: data.slug }),
        ...(data.bio !== undefined && { bio: data.bio }),
        ...(data.avatarImageId !== undefined && {
          avatarImageId: data.avatarImageId,
        }),
        ...(data.websiteUrl !== undefined && { websiteUrl: data.websiteUrl }),
        ...(data.socialLinks !== undefined && { socialLinks: data.socialLinks }),
      },
      select: adminAuthorSelect(now),
    });
  });
};

export const updateAuthorProfileStatus = (id: string, isActive: boolean) => {
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const existing = await tx.authorProfile.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      throw new AppError("Author profile not found", 404);
    }

    return tx.authorProfile.update({
      where: { id },
      data: { isActive },
      select: adminAuthorSelect(now),
    });
  });
};
