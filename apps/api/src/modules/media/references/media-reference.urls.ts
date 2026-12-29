import { candidateFingerprint } from "./media-reference.fingerprint.js";
import type {
  MediaCatalogEntry, MediaCandidate, MediaReferenceSource, ReferenceInventory,
  ExtractedMediaReferences,
} from "./media-reference.types.js";
import type { MediaUnresolvedReason } from "@prisma/client";

// Only URL syntax equivalences are applied. Query strings and paths remain distinct.
const mappingUrl = (value: string): string | null => {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
};

const normalizedHost = (host: string): string => host.toLowerCase().replace(/\.$/, "");

// A link's role alone does not establish that its target is an ordinary page.
// Recognize only the project's documented page-route shapes, without query
// parameters or encoded path components. Everything else stays unresolved.
// Media hosts and Cloudinary-style delivery paths take precedence over routes.
const isOrdinaryPage = (
  value: string, catalogHosts: ReadonlySet<string>, navigationOrigins: ReadonlySet<string>,
): boolean => {
  if (/[\u0000-\u0020\u007f\\]/.test(value)) return false;
  const mapped = mappingUrl(value);
  if (!mapped) return false;
  const url = new URL(mapped);
  const host = normalizedHost(url.hostname);
  if (!navigationOrigins.has(url.origin) || host === "res.cloudinary.com" || catalogHosts.has(host) || url.search ||
      /[%\\\\]/.test(url.pathname) || /\/(?:image|video|raw)\/upload(?:\/|$)/i.test(url.pathname)) return false;
  return /^\/(?:about|contact|privacy-policy|terms-and-conditions|affiliate-disclosure|search|latest|popular)\/?$/.test(url.pathname) ||
    /^\/(?:article|category|tag|author)\/[a-zA-Z0-9_-]+\/?$/.test(url.pathname);
};

export const resolveMediaCandidates = (
  extracted: ExtractedMediaReferences,
  catalog: MediaCatalogEntry[],
  navigationOrigins: ReadonlySet<string> = new Set(),
): Omit<ReferenceInventory, "source"> => {
  const byId = new Map<string, MediaCatalogEntry>();
  const byUrl = new Map<string, Set<string>>();
  const catalogHosts = new Set<string>();
  for (const entry of catalog) {
    byId.set(entry.id.toLowerCase(), entry);
    for (const value of entry.urls) {
      const key = mappingUrl(value);
      if (!key) continue;
      catalogHosts.add(normalizedHost(new URL(key).hostname));
      const ids = byUrl.get(key) ?? new Set<string>();
      ids.add(entry.id);
      byUrl.set(key, ids);
    }
  }
  const urlIds = (value: string): Set<string> => {
    const key = mappingUrl(value);
    return key ? byUrl.get(key) ?? new Set<string>() : new Set<string>();
  };
  const references: ReferenceInventory["references"] = [];
  const unresolved: ReferenceInventory["unresolved"] = extracted.issues.map((issue) => ({
    ...issue, reason: "UNSUPPORTED_CONTENT", candidateFingerprint: null,
  }));
  const reject = (candidate: MediaCandidate, reason: MediaUnresolvedReason) => {
    unresolved.push({
      kind: candidate.kind, location: candidate.location, reason,
      candidateFingerprint: candidateFingerprint(candidate.fingerprintValue),
    });
  };
  for (const candidate of extracted.candidates) {
    const id = candidate.valueType === "id" ? candidate.value : candidate.pairedId;
    const url = candidate.valueType === "url" ? candidate.value : candidate.pairedUrl;
    const idEntry = id ? byId.get(id.toLowerCase()) : undefined;
    const matches = url ? urlIds(url) : new Set<string>();
    if (matches.size > 1) {
      reject(candidate, "AMBIGUOUS_URL");
      continue;
    }
    if (id && !idEntry) {
      reject(candidate, "MISSING_MEDIA");
      continue;
    }
    if (id && url && (!idEntry || !matches.has(idEntry.id))) {
      reject(candidate, "ID_URL_MISMATCH");
      continue;
    }
    const mediaId = idEntry?.id ?? matches.values().next().value;
    if (!mediaId) {
      // Relative, opaque, media-looking and otherwise ambiguous targets are
      // unresolved. Only explicit page-route shapes in navigation fields
      // qualify for exclusion; an unfamiliar hostname is never sufficient.
      if (candidate.purpose === "navigation" && isOrdinaryPage(candidate.value, catalogHosts, navigationOrigins)) continue;
      reject(candidate, "UNMAPPED_URL");
      continue;
    }
    if (byId.get(mediaId.toLowerCase())?.status !== "READY") {
      reject(candidate, "MISSING_MEDIA");
      continue;
    }
    references.push({ mediaId, kind: candidate.kind, location: candidate.location });
  }
  const uniqueUnresolved = [...new Map(unresolved.map((entry) =>
    [`${entry.kind}:${entry.location}`, entry] as const)).values()];
  return {
    sourceFingerprint: extracted.sourceFingerprint, references, unresolved: uniqueUnresolved,
    complete: uniqueUnresolved.length === 0,
  };
};

export const resolveMediaReferences = (
  source: MediaReferenceSource, extracted: ExtractedMediaReferences, catalog: MediaCatalogEntry[],
  navigationOrigins: ReadonlySet<string> = new Set(),
): ReferenceInventory => ({ source, ...resolveMediaCandidates(extracted, catalog, navigationOrigins) });
