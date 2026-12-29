import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/database.js";
import type { MediaQueryInput, UpdateMediaInput } from "./media.types.js";

const mediaSummarySelect = {
  id: true,
  provider: true,
  publicId: true,
  providerAssetId: true,
  originalFilename: true,
  displayName: true,
  mimeType: true,
  format: true,
  resourceType: true,
  secureUrl: true,
  width: true,
  height: true,
  fileSize: true,
  altText: true,
  caption: true,
  description: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.MediaAssetSelect;

// These counts cover relational references only and exclude embedded Tiptap images.
const mediaDetailSelect = {
  ...mediaSummarySelect,
  variants: {
    orderBy: [{ variantKey: "asc" }, { id: "asc" }],
    select: {
      id: true,
      variantKey: true,
      publicId: true,
      secureUrl: true,
      format: true,
      width: true,
      height: true,
      fileSize: true,
      transformation: true,
      createdAt: true,
    },
  },
  _count: {
    select: {
      featuredArticles: true,
      avatarForAuthors: true,
      variants: true,
    },
  },
} satisfies Prisma.MediaAssetSelect;

export const findManyMedia = async (query: MediaQueryInput) => {
  const where: Prisma.MediaAssetWhereInput = {
    ...(query.search && {
      OR: [
        { originalFilename: { contains: query.search, mode: "insensitive" } },
        { displayName: { contains: query.search, mode: "insensitive" } },
      ],
    }),
    ...(query.resourceType && { resourceType: query.resourceType }),
    ...(query.status && { status: query.status }),
  };

  const orderBy: Prisma.MediaAssetOrderByWithRelationInput[] = [
    { [query.sortBy]: query.sortOrder },
    { id: "asc" },
  ];

  const [records, total] = await Promise.all([
    prisma.mediaAsset.findMany({
      where,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      orderBy,
      select: mediaSummarySelect,
    }),
    prisma.mediaAsset.count({ where }),
  ]);

  return { records, total };
};

export const findMediaById = (id: string) => {
  return prisma.mediaAsset.findUnique({
    where: { id },
    select: mediaDetailSelect,
  });
};

export const updateMediaMetadata = (id: string, input: UpdateMediaInput) => {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ updatedAt: Date }>>`
      SELECT "updatedAt" FROM "media_assets" WHERE "id" = ${id}::uuid FOR UPDATE
    `;
    const locked = rows[0];

    if (!locked) {
      return { kind: "not_found" } as const;
    }

    if (new Date(input.expectedUpdatedAt).getTime() !== locked.updatedAt.getTime()) {
      return { kind: "stale" } as const;
    }

    const media = await tx.mediaAsset.update({
      where: { id },
      data: {
        ...(input.displayName !== undefined && { displayName: input.displayName }),
        ...(input.altText !== undefined && { altText: input.altText }),
        ...(input.caption !== undefined && { caption: input.caption }),
        ...(input.description !== undefined && { description: input.description }),
        // Ensure consecutive edits cannot share the same millisecond version.
        updatedAt: new Date(Math.max(Date.now(), locked.updatedAt.getTime() + 1)),
      },
      select: mediaDetailSelect,
    });

    return { kind: "updated", media } as const;
  });
};
