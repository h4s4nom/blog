import { sourceFingerprint } from "./media-reference.fingerprint.js";
import { extractMediaReferences } from "./media-reference.extractor.js";
import { resolveMediaCandidates } from "./media-reference.urls.js";
import type { ExtractedMediaReferences, MediaCatalogEntry } from "./media-reference.types.js";

// These tables have no MediaReferenceOwnerType in the approved schema.
// Their results must be checked during coverage assessment, never persisted
// under a different owner's identity.
export const SUPPLEMENTAL_MEDIA_OWNER_TYPES = ["AFFILIATE_LINK", "MENU_ITEM", "REDIRECT"] as const;
export type SupplementalOwner = typeof SUPPLEMENTAL_MEDIA_OWNER_TYPES[number];

export const extractSupplementalMediaReferences = (
  owner: SupplementalOwner,
  fields: Record<string, unknown>,
): ExtractedMediaReferences => {
  if (owner === "AFFILIATE_LINK") {
    // The same conservative JSON field policy is used for flexible metadata.
    const result = extractMediaReferences({ ownerType: "SITE_SETTING", ownerId: "", fields: { value: fields.metadata } });
    result.sourceFingerprint = sourceFingerprint(fields);
    for (const candidate of result.candidates) candidate.location = candidate.location.replace(/^\/value(?=\/|$)/, "/metadata");
    for (const issue of result.issues) issue.location = issue.location.replace(/^\/value(?=\/|$)/, "/metadata");
    for (const key of ["destinationUrl", "affiliateUrl"]) {
      const value = fields[key];
      if (value == null) continue;
      if (typeof value !== "string" || !value) result.issues.push({ kind: "CONFIG_IMAGE_URL", location: `/${key}` });
      else result.candidates.push({ kind: "CONFIG_IMAGE_URL", location: `/${key}`, value,
        fingerprintValue: value, valueType: "url", purpose: "navigation" });
    }
    return result;
  }
  const key = owner === "MENU_ITEM" ? "url" : "toUrl";
  const value = fields[key];
  const result: ExtractedMediaReferences = { sourceFingerprint: sourceFingerprint(fields), candidates: [], issues: [] };
  if (value == null) return result;
  if (typeof value !== "string" || !value) {
    result.issues.push({ kind: "CONFIG_IMAGE_URL", location: `/${key}` });
  } else {
    result.candidates.push({
      kind: "CONFIG_IMAGE_URL", location: `/${key}`, value, fingerprintValue: value,
      valueType: "url", purpose: "navigation",
    });
  }
  return result;
};

// Mandatory readiness invariant: enumerate every row of every supplemental
// type under the index's exclusive lock. An unexamined source, a managed
// reference or an unresolved result blocks READY. The indexed owner list alone
// cannot establish global coverage. No readiness transition is implemented here.
export const assessSupplementalMediaSource = (
  owner: SupplementalOwner, fields: Record<string, unknown>, catalog: MediaCatalogEntry[],
  navigationOrigins: ReadonlySet<string> = new Set(),
): { blocksReadiness: boolean } => {
  const result = resolveMediaCandidates(extractSupplementalMediaReferences(owner, fields), catalog, navigationOrigins);
  return { blocksReadiness: !result.complete || result.references.length > 0 };
};
