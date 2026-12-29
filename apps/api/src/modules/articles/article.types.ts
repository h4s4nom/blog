import type { ArticleAuthorRole, ArticleStatus } from "@prisma/client";

export type TiptapMark = {
  type: string;
  attrs?: Record<string, unknown>;
};

export type TiptapNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
  marks?: TiptapMark[];
  text?: string;
};

export type TiptapDocument = {
  type: "doc";
  content: TiptapNode[];
};

export type ArticleAuthorInput = {
  userId: string;
  role: ArticleAuthorRole;
  position: number;
};

export type ArticleCategoryInput = {
  categoryId: string;
  isPrimary: boolean;
};

export type FeaturedImageSummaryDto = {
  id: string;
  secureUrl: string;
  altText: string | null;
  caption: string | null;
  width: number | null;
  height: number | null;
};

export type ArticleAuthorDto = {
  id: string;
  name: string;
  slug: string | null;
  role: ArticleAuthorRole;
  position: number;
};

export type ArticleCategoryDto = {
  id: string;
  name: string;
  slug: string;
  isPrimary: boolean;
};

export type ArticleTagDto = {
  id: string;
  name: string;
  slug: string;
};

export type ArticleSeoDto = {
  seoTitle: string | null;
  seoDescription: string | null;
  canonicalUrl: string | null;
  noIndex: boolean;
  noFollow: boolean;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImageUrl: string | null;
  twitterTitle: string | null;
  twitterDescription: string | null;
  twitterImageUrl: string | null;
};

export type PublicArticleSummaryDto = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  publishedAt: Date | null;
  updatedAt: Date;
  featuredImage: FeaturedImageSummaryDto | null;
  authors: ArticleAuthorDto[];
  categories: ArticleCategoryDto[];
  tags: ArticleTagDto[];
};

export type PublicArticleDetailDto = PublicArticleSummaryDto &
  ArticleSeoDto & {
    content: unknown;
    readingTimeMinutes: number;
  };

export type AdminUserRefDto = {
  id: string;
  name: string;
};

export type AdminArticleSummaryDto = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  status: ArticleStatus;
  scheduledAt: Date | null;
  publishedAt: Date | null;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  featuredImage: FeaturedImageSummaryDto | null;
  createdBy: AdminUserRefDto;
  authors: ArticleAuthorDto[];
  categories: ArticleCategoryDto[];
  tags: ArticleTagDto[];
  revisionCount: number;
};

export type AdminArticleDetailDto = AdminArticleSummaryDto &
  ArticleSeoDto & {
    content: unknown;
    contentHtml: string | null;
    updatedBy: AdminUserRefDto | null;
    reviewedBy: AdminUserRefDto | null;
    reviewedAt: Date | null;
    publishedBy: AdminUserRefDto | null;
  };

export type ArticleAccessContext = {
  requesterId: string;
  canPublish: boolean;
};

export type ArticleWorkflowAccessContext = ArticleAccessContext & {
  canUpdate: boolean;
  canDelete: boolean;
};

export type ArticleRevisionSummaryDto = {
  id: string;
  articleId: string;
  version: number;
  title: string;
  slug: string;
  excerpt: string | null;
  changeSummary: string | null;
  createdBy: AdminUserRefDto;
  createdAt: Date;
};

export type ArticleRevisionDetailDto = ArticleRevisionSummaryDto & {
  content: unknown;
  contentHtml: string | null;
};

export type ArticleStatusTransitionRule = {
  anyOfPermissions: ReadonlyArray<"article.update" | "article.publish" | "article.delete">;
  requireOwnershipWithoutPublish: boolean;
  requirePublishReadiness?: boolean;
  setReviewed?: boolean;
  clearReviewed?: boolean;
  setPublished?: boolean;
  clearPublished?: boolean;
  setArchived?: boolean;
  clearArchived?: boolean;
  clearScheduled?: boolean;
};

export const ARTICLE_ALLOWED_TRANSITIONS: Partial<
  Record<ArticleStatus, Partial<Record<ArticleStatus, ArticleStatusTransitionRule>>>
> = {
  DRAFT: {
    IN_REVIEW: {
      anyOfPermissions: ["article.update", "article.publish"],
      requireOwnershipWithoutPublish: true,
    },
    APPROVED: {
      anyOfPermissions: ["article.publish"],
      requireOwnershipWithoutPublish: false,
      setReviewed: true,
    },
    SCHEDULED: {
      anyOfPermissions: ["article.publish"],
      requireOwnershipWithoutPublish: false,
      requirePublishReadiness: true,
    },
    PUBLISHED: {
      anyOfPermissions: ["article.publish"],
      requireOwnershipWithoutPublish: false,
      requirePublishReadiness: true,
      setPublished: true,
      clearScheduled: true,
    },
    ARCHIVED: {
      anyOfPermissions: ["article.delete", "article.publish"],
      requireOwnershipWithoutPublish: true,
      setArchived: true,
      clearScheduled: true,
    },
  },
  IN_REVIEW: {
    DRAFT: {
      anyOfPermissions: ["article.update", "article.publish"],
      requireOwnershipWithoutPublish: true,
      clearReviewed: true,
    },
    APPROVED: {
      anyOfPermissions: ["article.publish"],
      requireOwnershipWithoutPublish: false,
      setReviewed: true,
    },
    PUBLISHED: {
      anyOfPermissions: ["article.publish"],
      requireOwnershipWithoutPublish: false,
      requirePublishReadiness: true,
      setReviewed: true,
      setPublished: true,
      clearScheduled: true,
    },
    ARCHIVED: {
      anyOfPermissions: ["article.delete", "article.publish"],
      requireOwnershipWithoutPublish: true,
      setArchived: true,
      clearScheduled: true,
    },
  },
  APPROVED: {
    DRAFT: {
      anyOfPermissions: ["article.publish"],
      requireOwnershipWithoutPublish: false,
      clearReviewed: true,
    },
    SCHEDULED: {
      anyOfPermissions: ["article.publish"],
      requireOwnershipWithoutPublish: false,
      requirePublishReadiness: true,
    },
    PUBLISHED: {
      anyOfPermissions: ["article.publish"],
      requireOwnershipWithoutPublish: false,
      requirePublishReadiness: true,
      setPublished: true,
      clearScheduled: true,
    },
    ARCHIVED: {
      anyOfPermissions: ["article.publish"],
      requireOwnershipWithoutPublish: false,
      setArchived: true,
      clearScheduled: true,
    },
  },
  SCHEDULED: {
    DRAFT: {
      anyOfPermissions: ["article.publish"],
      requireOwnershipWithoutPublish: false,
      clearScheduled: true,
      clearReviewed: true,
    },
    APPROVED: {
      anyOfPermissions: ["article.publish"],
      requireOwnershipWithoutPublish: false,
      clearScheduled: true,
    },
    PUBLISHED: {
      anyOfPermissions: ["article.publish"],
      requireOwnershipWithoutPublish: false,
      requirePublishReadiness: true,
      setPublished: true,
      clearScheduled: true,
    },
    ARCHIVED: {
      anyOfPermissions: ["article.publish"],
      requireOwnershipWithoutPublish: false,
      clearScheduled: true,
      setArchived: true,
    },
  },
  PUBLISHED: {
    DRAFT: {
      anyOfPermissions: ["article.publish"],
      requireOwnershipWithoutPublish: false,
      clearPublished: true,
      clearScheduled: true,
      clearReviewed: true,
    },
    ARCHIVED: {
      anyOfPermissions: ["article.publish"],
      requireOwnershipWithoutPublish: false,
      setArchived: true,
      clearScheduled: true,
    },
  },
  ARCHIVED: {
    DRAFT: {
      anyOfPermissions: ["article.publish"],
      requireOwnershipWithoutPublish: false,
      clearArchived: true,
      clearPublished: true,
      clearScheduled: true,
      clearReviewed: true,
    },
  },
};

export const NON_PUBLISHER_EDITABLE_STATUSES: readonly ArticleStatus[] = [
  "DRAFT",
  "IN_REVIEW",
];
