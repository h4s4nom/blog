import type { Prisma } from "@prisma/client";
import { isDeepStrictEqual } from "node:util";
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

// Uses the shared primary Prisma client for post-commit reconciliation.
export const findMediaByProviderKey = (provider: string, publicId: string) => {
  return prisma.mediaAsset.findUnique({
    where: { provider_publicId: { provider, publicId } },
    select: mediaDetailSelect,
  });
};

export type CreateReadyMediaAssetInput = {
  provider: string;
  publicId: string;
  providerAssetId: string;
  originalFilename: string;
  mimeType: string;
  format: string;
  secureUrl: string;
  width: number;
  height: number;
  fileSize: bigint;
  uploadedById: string;
};

export const createReadyMediaAsset = (input: CreateReadyMediaAssetInput) => {
  return prisma.$transaction((tx) =>
    tx.mediaAsset.create({
      data: {
        ...input,
        resourceType: "IMAGE",
        status: "READY",
      },
      select: mediaDetailSelect,
    }),
  );
};

export type CreateMediaVariantInput = {
  variantKey: string;
  publicId: string;
  secureUrl: string;
  format: string;
  width: number;
  height: number;
  /** Bytes reported by the provider for the stored asset. */
  fileSize: bigint;
  transformation: Prisma.InputJsonValue;
};

type MediaVariantRecord = Prisma.MediaVariantGetPayload<Record<string, never>>;

const matchesVariant = (record: MediaVariantRecord, input: CreateMediaVariantInput) =>
  record.publicId === input.publicId && record.secureUrl === input.secureUrl &&
  record.format === input.format && record.width === input.width &&
  record.height === input.height && record.fileSize === input.fileSize &&
  isDeepStrictEqual(record.transformation, input.transformation);

// Each key is independent. A concurrent insert may win the unique constraint.
export const reconcileMediaVariant = async (mediaId: string, input: CreateMediaVariantInput) => {
  const where = { mediaId_variantKey: { mediaId, variantKey: input.variantKey } };
  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.mediaVariant.findUnique({ where });
      if (existing) return matchesVariant(existing, input) ? "persisted" : "conflict";
      await tx.mediaVariant.create({ data: { ...input, mediaId } });
      return "persisted";
    });
  } catch {
    // Read from the primary after the transaction has ended. A missing row
    // cannot establish that the transaction rolled back.
    try {
      const existing = await prisma.mediaVariant.findUnique({ where });
      if (existing) return matchesVariant(existing, input) ? "persisted" : "conflict";
    } catch {
      // The outcome remains unknown.
    }
    return "persistence_unknown";
  }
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
