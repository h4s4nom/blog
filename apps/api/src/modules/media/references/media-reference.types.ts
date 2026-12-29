import type {
  MediaReferenceKind,
  MediaReferenceOwnerType,
  MediaUnresolvedReason,
} from "@prisma/client";

export const MEDIA_EXTRACTOR_VERSION = 1;
export const MEDIA_REFERENCE_INDEX_ID = "media-reference-index";

export type MediaReferenceSource = {
  ownerType: MediaReferenceOwnerType;
  ownerId: string;
  fields: Record<string, unknown>;
};

export type MediaCandidate = {
  kind: MediaReferenceKind;
  location: string;
  value: string;
  fingerprintValue: string;
  valueType: "id" | "url";
  purpose: "media" | "navigation";
  pairedId?: string;
  pairedUrl?: string;
};

export type ExtractionIssue = {
  location: string;
  kind: MediaReferenceKind;
};

export type ExtractedMediaReferences = {
  sourceFingerprint: string;
  candidates: MediaCandidate[];
  issues: ExtractionIssue[];
};

export type MediaCatalogEntry = {
  id: string;
  status: string;
  urls: string[];
};

export type ReferenceInventory = {
  source: MediaReferenceSource;
  sourceFingerprint: string;
  references: Array<{ mediaId: string; kind: MediaReferenceKind; location: string }>;
  unresolved: Array<{
    kind: MediaReferenceKind;
    location: string;
    reason: MediaUnresolvedReason;
    candidateFingerprint: string | null;
  }>;
  complete: boolean;
};
