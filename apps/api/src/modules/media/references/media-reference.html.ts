import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import type { MediaCandidate, ExtractionIssue } from "./media-reference.types.js";

type HtmlExtraction = { candidates: MediaCandidate[]; issues: ExtractionIssue[] };

// Attribute source text is retained for fingerprints. parse5's decoded value is
// used separately for mapping. A missing source location makes coverage incomplete.
const rawAttributeValue = (html: string, start: number, end: number): string | null => {
  const attribute = html.slice(start, end);
  const match = /^[^\t\n\f\r =]+[\t\n\f\r ]*=[\t\n\f\r ]*(?:"([^"]*)"|'([^']*)'|([^\t\n\f\r ]+))$/.exec(attribute);
  return match ? (match[1] ?? match[2] ?? match[3] ?? "") : null;
};

// Deliberately support a narrow subset of srcset. Reject non-ASCII input,
// including NBSP and other Unicode whitespace, instead of interpreting it as
// an HTML separator. Encoded URLs remain intact.
const parseSrcset = (value: string): string[] | null => {
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (!(code === 9 || code === 10 || code === 12 || code === 13 || (code >= 32 && code <= 126))) {
      return null;
    }
  }
  if (/,(?![\t\n\f\r ])/.test(value) || /data:/i.test(value)) return null;
  const urls: string[] = [];
  const descriptors = new Set<number>();
  let descriptorKind: "w" | "x" | undefined;
  for (const part of value.split(",")) {
    const match = /^[\t\n\f\r ]*([^\t\n\f\r ,]+)(?:[\t\n\f\r ]+([^\t\n\f\r ,]+))?[\t\n\f\r ]*$/.exec(part);
    if (!match?.[1]) return null;
    const descriptor = match[2] ?? "1x";
    if (!/^(?:[0-9]+w|(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)x)$/.test(descriptor)) return null;
    const kind = descriptor.endsWith("w") ? "w" : "x";
    const size = Number(descriptor.slice(0, -1));
    if (!Number.isFinite(size) || size <= 0 || (kind === "w" && !Number.isSafeInteger(size)) ||
        (descriptorKind !== undefined && descriptorKind !== kind) || descriptors.has(size)) return null;
    descriptorKind = kind;
    descriptors.add(size);
    urls.push(match[1]);
  }
  return urls.length ? urls : null;
};

export const extractHtmlMedia = (html: string, base: string): HtmlExtraction => {
  const result: HtmlExtraction = { candidates: [], issues: [] };
  const issue = (location: string) => {
    const safe = location.length <= 512 ? location : base;
    if (!result.issues.some((item) => item.location === safe)) {
      result.issues.push({ kind: "HTML_URL", location: safe });
    }
  };
  // Fragment parsing can discard document-level elements and raw-text
  // contents. Treat these constructs conservatively even if no node survives.
  if (/<(?:html|head|body|noscript|style|script|svg|math|object|embed|frameset|frame)\b/i.test(html)) issue(base);
  const fragment = parseFragment(html, {
    sourceCodeLocationInfo: true,
    onParseError: () => issue(base),
  });
  const visit = (node: DefaultTreeAdapterTypes.Node): void => {
    if ("tagName" in node) {
      const tag = node.tagName.toLowerCase();
      if (["style", "script", "svg", "math", "object", "embed", "link", "meta",
        "base", "frame", "frameset", "applet", "canvas", "portal"].includes(tag)) issue(base);
      const offset = node.sourceCodeLocation?.startTag?.startOffset;
      // A matching asset does not establish coverage of the embedded document.
      if (tag === "iframe") issue(offset === undefined ? base : `${base}/@${offset}/iframe`);
      const attrs = new Map(node.attrs.map((attr) => [attr.name.toLowerCase(), attr.value]));
      const supported = new Map<string, "media" | "navigation">();
      const hasChildSource = node.childNodes.some((child) =>
        "tagName" in child && child.tagName === "source" &&
        child.attrs.some((attr) => attr.name === "src" && Boolean(attr.value)));
      if ((tag === "img" && !attrs.get("src") && !attrs.get("srcset")) ||
          (tag === "source" && !attrs.get("src") && !attrs.get("srcset")) ||
          (["video", "audio"].includes(tag) && !attrs.get("src") && !hasChildSource) ||
          (tag === "iframe" && !attrs.get("src") && !attrs.has("srcdoc"))) issue(base);
      if (tag === "img") { supported.set("src", "media"); supported.set("srcset", "media"); }
      if (tag === "source" && node.parentNode && "tagName" in node.parentNode &&
          ["picture", "video", "audio"].includes(node.parentNode.tagName)) {
        supported.set("src", "media"); supported.set("srcset", "media");
      }
      if (tag === "video") { supported.set("src", "media"); supported.set("poster", "media"); }
      if (tag === "audio" || tag === "iframe") supported.set("src", "media");
      if (tag === "a") supported.set("href", "navigation");
      for (const [name, value] of attrs) {
        // Embedded documents and CSS can contain further references. Their
        // source locations are not supported by this extractor.
        if ((name === "style" && value) || name === "background" || name === "srcdoc" ||
            name === "imagesrcset" || name.startsWith("data-")) issue(base);
        if (!supported.has(name) && /(?:https?:\/\/|url\s*\()/i.test(value)) issue(base);
        if (["src", "srcset", "poster", "href", "data-src", "data-srcset", "xlink:href"].includes(name) &&
            !supported.has(name)) {
          issue(base);
          continue;
        }
        const purpose = supported.get(name);
        if (!purpose || !value) continue;
        const loc = node.sourceCodeLocation?.attrs?.[name];
        if (offset === undefined || !loc) { issue(base); continue; }
        const raw = rawAttributeValue(html, loc.startOffset, loc.endOffset);
        const location = `${base}/@${offset}/${name}`;
        if (raw === null || location.length > 512) { issue(base); continue; }
        if (name === "srcset") {
          // Entity decoding or unsupported token syntax prevents a reliable
          // correspondence between the source text and candidate URLs.
          const urls = raw === value ? parseSrcset(value) : null;
          if (!urls) { issue(location); continue; }
          urls.forEach((url, index) => {
            result.candidates.push({
              kind: "HTML_URL", location: `${location}/${index}`,
              value: url, fingerprintValue: url, valueType: "url", purpose,
            });
          });
        } else {
          result.candidates.push({
            kind: "HTML_URL", location, value, fingerprintValue: raw, valueType: "url", purpose,
          });
        }
      }
      if (tag === "template" && "content" in node) visit(node.content);
    }
    if ("childNodes" in node) node.childNodes.forEach(visit);
  };
  visit(fragment);
  return result;
};
