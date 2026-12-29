import type { UserStatus } from "@prisma/client";

export type SocialLinks = {
  twitter?: string | null;
  x?: string | null;
  linkedin?: string | null;
  github?: string | null;
  facebook?: string | null;
  instagram?: string | null;
  youtube?: string | null;
  tiktok?: string | null;
  medium?: string | null;
  substack?: string | null;
};

export type AuthorAvatarDto = {
  id: string;
  secureUrl: string;
  altText: string | null;
  caption: string | null;
  width: number | null;
  height: number | null;
};

export type AuthorSeoDto = {
  seoTitle: string | null;
  seoDescription: string | null;
  canonicalUrl: string | null;
  noIndex: boolean;
  noFollow: boolean;
  ogImageUrl: string | null;
};

export type PublicAuthorSummaryDto = {
  id: string;
  displayName: string;
  slug: string;
  bio: string | null;
  avatar: AuthorAvatarDto | null;
  websiteUrl: string | null;
  socialLinks: SocialLinks | null;
  articleCount: number;
};

export type PublicAuthorDetailDto = PublicAuthorSummaryDto & AuthorSeoDto;

export type AdminAuthorUserRefDto = {
  id: string;
  name: string;
  status: UserStatus;
};

export type AdminAuthorDto = {
  id: string;
  userId: string;
  displayName: string;
  slug: string;
  bio: string | null;
  avatar: AuthorAvatarDto | null;
  websiteUrl: string | null;
  socialLinks: SocialLinks | null;
  isActive: boolean;
  user: AdminAuthorUserRefDto;
  totalArticleCount: number;
  publishedArticleCount: number;
  createdAt: Date;
  updatedAt: Date;
} & AuthorSeoDto;
