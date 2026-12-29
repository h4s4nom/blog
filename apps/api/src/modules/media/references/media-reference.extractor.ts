import type { MediaReferenceKind } from "@prisma/client";
import { tiptapDocumentSchema } from "../../articles/article.validation.js";
import { sourceFingerprint } from "./media-reference.fingerprint.js";
import { extractHtmlMedia } from "./media-reference.html.js";
import type {
  ExtractedMediaReferences, MediaCandidate, MediaReferenceSource,
} from "./media-reference.types.js";

const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const pointer = (key: string): string => key.replace(/~/g, "~0").replace(/\//g, "~1");
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ordinaryNodes = new Set([
  "doc", "paragraph", "heading", "text", "hardBreak", "horizontalRule",
  "blockquote", "bulletList", "orderedList", "listItem", "codeBlock",
  "table", "tableRow", "tableHeader", "tableCell", "gallery", "relatedArticles",
]);
const attributes: Record<string, readonly string[]> = {
  doc: [], paragraph: ["textAlign"], heading: ["level", "textAlign"],
  text: [], hardBreak: [], horizontalRule: [], blockquote: [], bulletList: [],
  orderedList: ["start"], listItem: [], codeBlock: ["language"],
  table: [], tableRow: [], tableHeader: ["colspan", "rowspan", "colwidth"],
  tableCell: ["colspan", "rowspan", "colwidth"], gallery: ["layout", "columns"],
  relatedArticles: ["articleIds", "title", "layout"],
  image: ["src", "mediaAssetId", "alt", "title", "caption", "alignment", "width", "height"],
  video: ["src", "poster", "provider", "title", "caption", "width", "height"],
  embed: ["url", "provider", "title", "caption", "height"],
  affiliateButton: ["affiliateLinkId", "url", "label", "style", "alignment", "rel"],
};

export const extractMediaReferences = (source: MediaReferenceSource): ExtractedMediaReferences => {
  const result: ExtractedMediaReferences = {
    sourceFingerprint: sourceFingerprint(source.fields), candidates: [], issues: [],
  };
  const issue = (location: string, kind: MediaReferenceKind = "CONFIG_IMAGE_URL") => {
    // Never truncate a location into another location. Record the containing field instead.
    const safe = location.length <= 512 ? location : location.split("/")[1] ? `/${location.split("/")[1]}` : "/";
    if (!result.issues.some((entry) => entry.location === safe && entry.kind === kind)) {
      result.issues.push({ location: safe, kind });
    }
  };
  const add = (
    value: unknown, location: string, kind: MediaReferenceKind,
    valueType: "id" | "url", purpose: MediaCandidate["purpose"] = "media",
    pair?: { id?: string; url?: string },
  ) => {
    if (value === null || value === undefined) return;
    if (typeof value !== "string" || !value || location.length > 512 ||
        (valueType === "id" && !uuid.test(value))) {
      issue(location, kind); return;
    }
    result.candidates.push({
      kind, location, value, fingerprintValue: value, valueType, purpose,
      ...(pair?.id !== undefined && { pairedId: pair.id }),
      ...(pair?.url !== undefined && { pairedUrl: pair.url }),
    });
  };
  const walk = (node: unknown, path: string, depth: number): void => {
    if (depth > 100 || !object(node) || typeof node.type !== "string") {
      issue(path, "TIPTAP_URL"); return;
    }
    const type = node.type;
    const attrs = node.attrs === undefined ? {} : node.attrs;
    if (!Object.hasOwn(attributes, type) || !object(attrs) ||
        Object.keys(attrs).some((key) => !attributes[type]?.includes(key))) {
      issue(path, "TIPTAP_URL");
    }
    if (object(attrs)) {
      if (type === "image") {
        const id = attrs.mediaAssetId;
        const url = attrs.src;
        if (id != null && (typeof id !== "string" || !uuid.test(id))) issue(`${path}/attrs/mediaAssetId`, "TIPTAP_ID");
        if (url != null && typeof url !== "string") issue(`${path}/attrs/src`, "TIPTAP_URL");
        add(id, `${path}/attrs/mediaAssetId`, "TIPTAP_ID", "id", "media",
          typeof url === "string" ? { url } : undefined);
        add(url, `${path}/attrs/src`, "TIPTAP_URL", "url", "media",
          typeof id === "string" ? { id } : undefined);
        if (url == null) issue(`${path}/attrs/src`, "TIPTAP_URL");
      } else if (type === "video") {
        add(attrs.src, `${path}/attrs/src`, "TIPTAP_URL", "url", "media");
        add(attrs.poster, `${path}/attrs/poster`, "TIPTAP_URL", "url");
      } else if (type === "embed" || type === "affiliateButton") {
        // Retain the URL candidate, but do not claim coverage of embedded content.
        if (type === "embed") issue(path, "TIPTAP_URL");
        add(attrs.url, `${path}/attrs/url`, "TIPTAP_URL", "url", type === "embed" ? "media" : "navigation");
      } else if (!ordinaryNodes.has(type)) issue(path, "TIPTAP_URL");
    }
    if (Object.keys(node).some((key) => !["type", "attrs", "content", "marks", "text"].includes(key))) {
      issue(path, "TIPTAP_URL");
    }
    if (node.marks !== undefined) {
      if (!Array.isArray(node.marks)) issue(`${path}/marks`, "TIPTAP_URL");
      else node.marks.forEach((mark, index) => {
        const markPath = `${path}/marks/${index}`;
        if (!object(mark) || typeof mark.type !== "string") { issue(markPath, "TIPTAP_URL"); return; }
        if (mark.type === "link" && object(mark.attrs)) {
          add(mark.attrs.href, `${markPath}/attrs/href`, "TIPTAP_URL", "url", "navigation");
          if (Object.keys(mark.attrs).some((key) => !["href", "target", "rel", "title"].includes(key))) issue(markPath, "TIPTAP_URL");
          if (mark.attrs.href == null) issue(markPath, "TIPTAP_URL");
        } else if (!["bold", "italic", "underline", "strike", "code", "subscript", "superscript"].includes(mark.type) ||
            mark.attrs !== undefined) issue(markPath, "TIPTAP_URL");
      });
    }
    if (node.content !== undefined) {
      if (!Array.isArray(node.content)) issue(`${path}/content`, "TIPTAP_URL");
      else node.content.forEach((child, index) => walk(child, `${path}/content/${index}`, depth + 1));
    }
  };
  const configKeys = new Set([
    "imageUrl", "imageUrls", "thumbnailUrl", "posterUrl", "avatarUrl", "logoUrl",
    "backgroundImageUrl", "heroImageUrl", "ogImageUrl", "twitterImageUrl",
  ]);
  const config = (value: unknown, path: string, depth: number): void => {
    if (value == null) return;
    if (depth > 100) { issue(path); return; }
    if (Array.isArray(value)) {
      value.forEach((item, index) => config(item, `${path}/${index}`, depth + 1));
    } else if (object(value)) {
      for (const key of Object.keys(value).sort()) {
        const next = `${path}/${pointer(key)}`;
        const item = value[key];
        if (configKeys.has(key)) {
          if (Array.isArray(item)) item.forEach((v, i) => add(v, `${next}/${i}`, "CONFIG_IMAGE_URL", "url"));
          else add(item, next, "CONFIG_IMAGE_URL", "url");
        } else if (key === "mediaAssetId") add(item, next, "TIPTAP_ID", "id");
        else {
          // Flexible JSON has no approved rendering schema yet. Retain coverage uncertainty.
          issue(next);
          if (object(item) || Array.isArray(item)) config(item, next, depth + 1);
        }
      }
    } else issue(path);
  };
  const f = source.fields;
  const seo = () => {
    for (const key of ["ogImageUrl", "twitterImageUrl"]) add(f[key], `/${key}`, "SEO_IMAGE_URL", "url");
    add(f.canonicalUrl, "/canonicalUrl", "SEO_IMAGE_URL", "url", "navigation");
  };
  switch (source.ownerType) {
    case "ARTICLE":
      add(f.featuredImageId, "/featuredImageId", "FEATURED_IMAGE", "id");
      seo();
      // fall through to shared article/revision content
    case "ARTICLE_REVISION":
      // Historical documents may predate the current editor contract. Retain
      // extracted candidates, but never declare an invalid document complete.
      {
        const parsed = tiptapDocumentSchema.safeParse(f.content);
        if (!parsed.success) {
          for (const error of parsed.error.issues) {
            const path = error.path.map((part) => pointer(String(part))).join("/");
            issue(path ? `/content/${path}` : "/content", "TIPTAP_URL");
          }
        }
      }
      walk(f.content, "/content", 0);
      if (f.contentHtml != null) {
        if (typeof f.contentHtml !== "string") issue("/contentHtml", "HTML_URL");
        else {
          const html = extractHtmlMedia(f.contentHtml, "/contentHtml");
          result.candidates.push(...html.candidates);
          result.issues.push(...html.issues);
        }
      }
      break;
    case "AUTHOR_PROFILE":
      add(f.avatarImageId, "/avatarImageId", "AUTHOR_AVATAR", "id");
      add(f.websiteUrl, "/websiteUrl", "CONFIG_IMAGE_URL", "url", "navigation");
      if (f.socialLinks != null) {
        if (!object(f.socialLinks)) issue("/socialLinks");
        else for (const key of Object.keys(f.socialLinks).sort()) {
          if (!["twitter", "x", "linkedin", "github", "facebook", "instagram", "youtube", "tiktok", "medium", "substack"].includes(key)) {
            issue("/socialLinks"); continue;
          }
          add(f.socialLinks[key], `/socialLinks/${key}`, "CONFIG_IMAGE_URL", "url", "navigation");
        }
      }
      break;
    case "CATEGORY": case "TAG": case "USER": case "PAGE":
      seo(); break;
    case "THEME_PRESET":
      add(f.previewUrl, "/previewUrl", "CONFIG_IMAGE_URL", "url");
      config(f.config, "/config", 0); break;
    case "SITE_SETTING": config(f.value, "/value", 0); break;
    case "DESIGN_CONFIGURATION": config(f.config, "/config", 0); break;
    case "PAGE_SECTION": config(f.settings, "/settings", 0); break;
  }
  return result;
};
