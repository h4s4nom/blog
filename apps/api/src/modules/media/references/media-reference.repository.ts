import { createHash } from "node:crypto";
import { Prisma, type PrismaClient, type MediaReferenceOwnerType } from "@prisma/client";
import { extractMediaReferences } from "./media-reference.extractor.js";
import { sourceFingerprint } from "./media-reference.fingerprint.js";
import { resolveMediaReferences } from "./media-reference.urls.js";
import {
  MEDIA_EXTRACTOR_VERSION, MEDIA_REFERENCE_INDEX_ID, type MediaReferenceSource,
} from "./media-reference.types.js";

const tables: Record<MediaReferenceOwnerType, string> = {
  ARTICLE: "articles", ARTICLE_REVISION: "article_revisions",
  AUTHOR_PROFILE: "author_profiles", CATEGORY: "categories", TAG: "tags",
  USER: "users", PAGE: "pages", PAGE_SECTION: "page_sections",
  SITE_SETTING: "site_settings", DESIGN_CONFIGURATION: "design_configurations",
  THEME_PRESET: "theme_presets",
};

const readSource = async (
  tx: Prisma.TransactionClient, ownerType: MediaReferenceOwnerType, id: string,
): Promise<Record<string, unknown> | null> => {
  switch (ownerType) {
    case "ARTICLE": return tx.article.findUnique({ where: { id }, select: {
      featuredImageId: true, content: true, contentHtml: true, ogImageUrl: true,
      twitterImageUrl: true, canonicalUrl: true,
    } });
    case "ARTICLE_REVISION": return tx.articleRevision.findUnique({ where: { id }, select: {
      content: true, contentHtml: true,
    } });
    case "AUTHOR_PROFILE": return tx.authorProfile.findUnique({ where: { id }, select: {
      avatarImageId: true, websiteUrl: true, socialLinks: true,
    } });
    case "CATEGORY": return tx.category.findUnique({ where: { id }, select: { ogImageUrl: true, canonicalUrl: true } });
    case "TAG": return tx.tag.findUnique({ where: { id }, select: { ogImageUrl: true, canonicalUrl: true } });
    case "USER": return tx.user.findUnique({ where: { id }, select: { ogImageUrl: true, canonicalUrl: true } });
    case "PAGE": return tx.page.findUnique({ where: { id }, select: { ogImageUrl: true, canonicalUrl: true } });
    case "PAGE_SECTION": return tx.pageSection.findUnique({ where: { id }, select: { settings: true } });
    case "SITE_SETTING": return tx.siteSetting.findUnique({ where: { id }, select: { value: true } });
    case "DESIGN_CONFIGURATION": return tx.designConfiguration.findUnique({ where: { id }, select: { config: true } });
    case "THEME_PRESET": return tx.themePreset.findUnique({ where: { id }, select: { previewUrl: true, config: true } });
  }
};

export type MediaReferenceOwnerKey = {
  ownerType: MediaReferenceOwnerType;
  ownerId: string;
};

const sourceLockKey = (table: string, id: string): bigint =>
  createHash("sha256").update("media-reference-source-v1").update(Buffer.from([0]))
    .update(table).update(Buffer.from([0])).update(id).digest().readBigInt64BE();

// Inventory-only, for the non-READY index. This entry point deliberately
// exposes neither a transaction client nor a write callback. It cannot mutate
// source owners, directly or through nested writes or cascades.
//
// Coordinated source writes require a separate integration design. That design
// must account for all affected owners and related-domain locks before media
// locks, including implicit foreign-key locks and cascades. Do not combine
// this helper with independent source writes or use it to enable READY.
export const refreshMediaReferenceInventory = async (
  client: PrismaClient,
  owners: MediaReferenceOwnerKey[],
  // Supply only explicitly approved application origins, never request input.
  navigationOrigins: ReadonlySet<string> = new Set(),
): Promise<void> => client.$transaction(async (tx) => {
  if (!owners.length) throw new Error("Media reference owners are required");
  const ordered = owners.map((owner) => {
    const ownerId = owner.ownerId.toLowerCase();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(ownerId) ||
        !Object.hasOwn(tables, owner.ownerType)) throw new Error("Invalid media reference owner");
    return { ownerType: owner.ownerType, ownerId, table: tables[owner.ownerType] };
  }).sort((a, b) => a.table < b.table ? -1 : a.table > b.table ? 1 :
    a.ownerId < b.ownerId ? -1 : a.ownerId > b.ownerId ? 1 : 0);
  if (new Set(ordered.map((c) => `${c.table}:${c.ownerId}`)).size !== ordered.length) {
    throw new Error("Duplicate media reference owner");
  }
  const states = await tx.$queryRaw<Array<{ status: string; extractorVersion: number }>>`
    SELECT "status"::text AS "status", "extractorVersion" FROM "media_reference_index_state"
    WHERE "id" = ${MEDIA_REFERENCE_INDEX_ID} FOR SHARE
  `;
  const state = states[0];
  if (!state || state.extractorVersion !== MEDIA_EXTRACTOR_VERSION ||
      !["BUILDING", "INCOMPLETE"].includes(state.status)) {
    throw new Error("Inventory refresh requires a matching, non-READY index");
  }
  const keys = [...new Set(ordered.map((c) => sourceLockKey(c.table, c.ownerId)))]
    .sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  for (const key of keys) {
    await tx.$queryRaw(Prisma.sql`SELECT 1 AS locked FROM pg_advisory_xact_lock(${key}::bigint)`);
  }
  for (const owner of ordered) {
    const rows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT "id" FROM ${Prisma.raw(`"${owner.table}"`)}
      WHERE "id" = ${owner.ownerId}::uuid FOR UPDATE
    `);
    if (!rows.length) throw new Error("Media reference source not found");
  }
  const catalog = await tx.mediaAsset.findMany({ select: {
    id: true, status: true, secureUrl: true, variants: { select: { secureUrl: true } },
  } });
  const entries = catalog.map((row) => ({
    id: row.id, status: row.status, urls: [row.secureUrl, ...row.variants.map((v) => v.secureUrl)],
  }));
  const plans = [];
  for (const owner of ordered) {
    const fields = await readSource(tx, owner.ownerType, owner.ownerId);
    if (!fields) throw new Error("Media reference source not found");
    const source: MediaReferenceSource = { ownerType: owner.ownerType, ownerId: owner.ownerId, fields };
    const inventory = resolveMediaReferences(source, extractMediaReferences(source), entries, navigationOrigins);
    plans.push({ owner, inventory });
  }
  const old = await tx.mediaReference.findMany({
    where: { OR: ordered.map((c) => ({ ownerType: c.ownerType, ownerId: c.ownerId })) },
    select: { mediaId: true },
  });
  const ids = [...new Set([
    ...old.map((r) => r.mediaId), ...plans.flatMap((p) => p.inventory.references.map((r) => r.mediaId)),
  ])].sort();
  const locked = ids.length ? await tx.$queryRaw<Array<{ id: string; status: string }>>(Prisma.sql`
    SELECT "id", "status"::text AS "status" FROM "media_assets"
    WHERE "id" IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})
    ORDER BY "id" FOR SHARE
  `) : [];
  const statuses = new Map(locked.map((row) => [row.id, row.status]));
  if (plans.some((p) => p.inventory.references.some((r) => statuses.get(r.mediaId) !== "READY"))) {
    throw new Error("Media reference target changed during extraction");
  }
  // Re-read locked sources before replacing any inventory. A mismatch aborts
  // the entire transaction. No caller-provided snapshot is accepted.
  for (const { owner, inventory } of plans) {
    const actual = await readSource(tx, owner.ownerType, owner.ownerId);
    if (!actual || sourceFingerprint(actual) !== inventory.sourceFingerprint) {
      throw new Error("Media reference source changed during extraction");
    }
  }
  for (const { owner: { ownerType, ownerId }, inventory } of plans) {
    await tx.mediaReference.deleteMany({ where: { ownerType, ownerId } });
    await tx.mediaUnresolvedReference.deleteMany({ where: { ownerType, ownerId } });
    const coverage = inventory.complete ? "COMPLETE" : "INCOMPLETE";
    await tx.mediaReferenceOwner.upsert({
      where: { ownerType_ownerId: { ownerType, ownerId } },
      create: { ownerType, ownerId, extractorVersion: MEDIA_EXTRACTOR_VERSION,
        sourceFingerprint: inventory.sourceFingerprint, coverage },
      update: { extractorVersion: MEDIA_EXTRACTOR_VERSION,
        sourceFingerprint: inventory.sourceFingerprint, coverage },
    });
    if (inventory.references.length) {
      await tx.mediaReference.createMany({ data: inventory.references.map((r) => ({ ...r, ownerType, ownerId })) });
    }
    if (inventory.unresolved.length) {
      await tx.mediaUnresolvedReference.createMany({ data: inventory.unresolved.map((r) => ({ ...r, ownerType, ownerId })) });
    }
  }
});

