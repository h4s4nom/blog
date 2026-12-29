-- CreateEnum
CREATE TYPE "MediaDeletionStatus" AS ENUM ('REQUESTED', 'PROCESSING', 'RECONCILIATION_REQUIRED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "MediaDeletionItemStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'CONFIRMED_ABSENT', 'UNKNOWN', 'FAILED');

-- CreateEnum
CREATE TYPE "MediaDeletionAttemptOutcome" AS ENUM ('STARTED', 'CONFIRMED_ABSENT', 'UNKNOWN', 'FAILED');

-- CreateEnum
CREATE TYPE "MediaReferenceKind" AS ENUM ('FEATURED_IMAGE', 'AUTHOR_AVATAR', 'TIPTAP_ID', 'TIPTAP_URL', 'HTML_URL', 'SEO_IMAGE_URL', 'CONFIG_IMAGE_URL');

-- CreateEnum
CREATE TYPE "MediaReferenceOwnerType" AS ENUM ('ARTICLE', 'ARTICLE_REVISION', 'AUTHOR_PROFILE', 'CATEGORY', 'TAG', 'USER', 'PAGE', 'PAGE_SECTION', 'SITE_SETTING', 'DESIGN_CONFIGURATION', 'THEME_PRESET');

-- CreateEnum
CREATE TYPE "MediaReferenceCoverage" AS ENUM ('COMPLETE', 'INCOMPLETE');

-- CreateEnum
CREATE TYPE "MediaReferenceIndexStatus" AS ENUM ('BUILDING', 'READY', 'INCOMPLETE');

-- CreateEnum
CREATE TYPE "MediaUnresolvedReason" AS ENUM ('UNMAPPED_URL', 'AMBIGUOUS_URL', 'MISSING_MEDIA', 'ID_URL_MISMATCH', 'UNSUPPORTED_CONTENT');

-- AlterEnum
ALTER TYPE "MediaStatus" ADD VALUE 'DELETING';

-- CreateTable
CREATE TABLE "media_deletion_requests" (
    "id" UUID NOT NULL,
    "mediaId" UUID NOT NULL,
    "requestedById" UUID NOT NULL,
    "status" "MediaDeletionStatus" NOT NULL DEFAULT 'REQUESTED',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "completedAt" TIMESTAMPTZ(6),

    CONSTRAINT "media_deletion_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_deletion_items" (
    "id" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "itemKey" VARCHAR(150) NOT NULL,
    "provider" VARCHAR(50) NOT NULL,
    "publicId" VARCHAR(500) NOT NULL,
    "providerAssetId" VARCHAR(255),
    "resourceType" "MediaResourceType" NOT NULL,
    "deliveryType" VARCHAR(50) NOT NULL,
    "status" "MediaDeletionItemStatus" NOT NULL DEFAULT 'PENDING',
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "lastAttemptAt" TIMESTAMPTZ(6),
    "confirmedAt" TIMESTAMPTZ(6),
    "leaseUntil" TIMESTAMPTZ(6),
    "leaseToken" UUID,

    CONSTRAINT "media_deletion_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_deletion_attempts" (
    "id" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "outcome" "MediaDeletionAttemptOutcome" NOT NULL DEFAULT 'STARTED',
    "actorId" UUID,
    "failureCode" VARCHAR(100),
    "evidenceCode" VARCHAR(100),
    "startedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMPTZ(6),

    CONSTRAINT "media_deletion_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_reference_owners" (
    "ownerType" "MediaReferenceOwnerType" NOT NULL,
    "ownerId" UUID NOT NULL,
    "coverage" "MediaReferenceCoverage" NOT NULL DEFAULT 'INCOMPLETE',
    "extractorVersion" INTEGER NOT NULL,
    "sourceFingerprint" VARCHAR(64),
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "media_reference_owners_pkey" PRIMARY KEY ("ownerType","ownerId")
);

-- CreateTable
CREATE TABLE "media_references" (
    "id" UUID NOT NULL,
    "mediaId" UUID NOT NULL,
    "ownerType" "MediaReferenceOwnerType" NOT NULL,
    "ownerId" UUID NOT NULL,
    "kind" "MediaReferenceKind" NOT NULL,
    "location" VARCHAR(512) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_references_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_unresolved_references" (
    "id" UUID NOT NULL,
    "ownerType" "MediaReferenceOwnerType" NOT NULL,
    "ownerId" UUID NOT NULL,
    "kind" "MediaReferenceKind" NOT NULL,
    "location" VARCHAR(512) NOT NULL,
    "reason" "MediaUnresolvedReason" NOT NULL,
    "candidateFingerprint" VARCHAR(64),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "media_unresolved_references_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_reference_index_state" (
    "id" VARCHAR(50) NOT NULL,
    "status" "MediaReferenceIndexStatus" NOT NULL DEFAULT 'BUILDING',
    "extractorVersion" INTEGER NOT NULL,
    "completedAt" TIMESTAMPTZ(6),
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "media_reference_index_state_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "media_deletion_requests_mediaId_key" ON "media_deletion_requests"("mediaId");

-- CreateIndex
CREATE INDEX "media_deletion_requests_status_createdAt_idx" ON "media_deletion_requests"("status", "createdAt");

-- CreateIndex
CREATE INDEX "media_deletion_requests_requestedById_createdAt_idx" ON "media_deletion_requests"("requestedById", "createdAt");

-- CreateIndex
CREATE INDEX "media_deletion_items_status_leaseUntil_idx" ON "media_deletion_items"("status", "leaseUntil");

-- CreateIndex
CREATE UNIQUE INDEX "media_deletion_items_requestId_itemKey_key" ON "media_deletion_items"("requestId", "itemKey");

-- CreateIndex
CREATE UNIQUE INDEX "media_deletion_items_requestId_provider_publicId_resourceTy_key" ON "media_deletion_items"("requestId", "provider", "publicId", "resourceType", "deliveryType");

-- CreateIndex
CREATE UNIQUE INDEX "media_deletion_attempts_itemId_attemptNumber_key" ON "media_deletion_attempts"("itemId", "attemptNumber");

-- CreateIndex
CREATE INDEX "media_reference_owners_coverage_idx" ON "media_reference_owners"("coverage");

-- CreateIndex
CREATE INDEX "media_references_ownerType_ownerId_idx" ON "media_references"("ownerType", "ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "media_references_mediaId_ownerType_ownerId_kind_location_key" ON "media_references"("mediaId", "ownerType", "ownerId", "kind", "location");

-- CreateIndex
CREATE INDEX "media_unresolved_references_reason_idx" ON "media_unresolved_references"("reason");

-- CreateIndex
CREATE UNIQUE INDEX "media_unresolved_references_ownerType_ownerId_kind_location_key" ON "media_unresolved_references"("ownerType", "ownerId", "kind", "location");

-- AddForeignKey
ALTER TABLE "media_deletion_items" ADD CONSTRAINT "media_deletion_items_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "media_deletion_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_deletion_attempts" ADD CONSTRAINT "media_deletion_attempts_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "media_deletion_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_references" ADD CONSTRAINT "media_references_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_references" ADD CONSTRAINT "media_references_ownerType_ownerId_fkey" FOREIGN KEY ("ownerType", "ownerId") REFERENCES "media_reference_owners"("ownerType", "ownerId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_unresolved_references" ADD CONSTRAINT "media_unresolved_references_ownerType_ownerId_fkey" FOREIGN KEY ("ownerType", "ownerId") REFERENCES "media_reference_owners"("ownerType", "ownerId") ON DELETE RESTRICT ON UPDATE CASCADE;
