import { z } from "zod";
import { positiveQueryInt } from "../../middlewares/validate.middleware.js";
import {
  httpUrlSchema,
  slugSchema,
} from "../../utils/content-validation.js";
import type { TiptapDocument } from "./article.types.js";

// ============================================
// STRICT TIPTAP JSON VALIDATION
// ============================================

const MAX_TIPTAP_DEPTH = 20;
const MAX_TIPTAP_NODES = 5000;

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null && !Array.isArray(value);
};

const hasOnlyKeys = (
  obj: Record<string, unknown>,
  allowed: ReadonlySet<string>,
): boolean => {
  return Object.keys(obj).every((key) => allowed.has(key));
};

const isSafeHttpUrl = (value: unknown): boolean => {
  return typeof value === "string" && httpUrlSchema.safeParse(value).success;
};

const isUuid = (value: unknown): boolean => {
  return typeof value === "string" && z.uuid().safeParse(value).success;
};

const isOptionalString = (value: unknown, maxLen: number): boolean => {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.length <= maxLen)
  );
};

const isOptionalPositiveInt = (
  value: unknown,
  max?: number,
): boolean => {
  if (value === undefined || value === null) {
    return true;
  }

  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    (max === undefined || value <= max)
  );
};

const isOptionalEnum = (
  value: unknown,
  allowed: ReadonlySet<string>,
): boolean => {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && allowed.has(value))
  );
};

const TEXT_ALIGN_VALUES = new Set(["left", "center", "right", "justify"]);
const MEDIA_ALIGN_VALUES = new Set(["left", "center", "right", "full"]);
const BUTTON_ALIGN_VALUES = new Set(["left", "center", "right"]);
const BUTTON_STYLE_VALUES = new Set(["primary", "secondary", "outline", "ghost"]);
const GALLERY_LAYOUT_VALUES = new Set(["grid", "masonry", "carousel"]);
const RELATED_LAYOUT_VALUES = new Set(["grid", "list", "compact"]);
const VIDEO_PROVIDERS = new Set(["youtube", "vimeo", "cloudinary", "direct"]);
const EMBED_PROVIDERS = new Set([
  "youtube",
  "vimeo",
  "twitter",
  "instagram",
  "tiktok",
  "other",
]);
const LINK_TARGETS = new Set(["_blank", "_self"]);

const NO_ATTR_MARKS = new Set([
  "bold",
  "italic",
  "underline",
  "strike",
  "code",
  "subscript",
  "superscript",
]);

const LINK_ATTR_KEYS = new Set(["href", "target", "rel", "title"]);

const validateMark = (
  mark: unknown,
  ctx: z.RefinementCtx,
  path: Array<string | number>,
): boolean => {
  if (!isPlainObject(mark)) {
    ctx.addIssue({
      code: "custom",
      message: "Each mark must be an object",
      path,
    });
    return false;
  }

  const type = mark.type;

  if (typeof type !== "string") {
    ctx.addIssue({
      code: "custom",
      message: "Mark type must be a string",
      path: [...path, "type"],
    });
    return false;
  }

  if (!hasOnlyKeys(mark, new Set(["type", "attrs"]))) {
    ctx.addIssue({
      code: "custom",
      message: `Mark "${type}" contains unsupported properties`,
      path,
    });
    return false;
  }

  if (NO_ATTR_MARKS.has(type)) {
    if (mark.attrs !== undefined) {
      ctx.addIssue({
        code: "custom",
        message: `Mark "${type}" does not accept attributes`,
        path: [...path, "attrs"],
      });
      return false;
    }

    return true;
  }

  if (type === "link") {
    if (!isPlainObject(mark.attrs)) {
      ctx.addIssue({
        code: "custom",
        message: 'Mark "link" requires an attrs object with a valid href',
        path: [...path, "attrs"],
      });
      return false;
    }

    if (!hasOnlyKeys(mark.attrs, LINK_ATTR_KEYS)) {
      ctx.addIssue({
        code: "custom",
        message: 'Mark "link" contains unsupported attributes',
        path: [...path, "attrs"],
      });
      return false;
    }

    if (!isSafeHttpUrl(mark.attrs.href)) {
      ctx.addIssue({
        code: "custom",
        message: 'Link mark "href" must be a valid HTTP or HTTPS URL',
        path: [...path, "attrs", "href"],
      });
      return false;
    }

    if (!isOptionalEnum(mark.attrs.target, LINK_TARGETS)) {
      ctx.addIssue({
        code: "custom",
        message: 'Link mark "target" must be "_blank" or "_self"',
        path: [...path, "attrs", "target"],
      });
      return false;
    }

    if (
      !isOptionalString(mark.attrs.rel, 120) ||
      !isOptionalString(mark.attrs.title, 255)
    ) {
      ctx.addIssue({
        code: "custom",
        message: 'Link mark "rel" or "title" is invalid',
        path: [...path, "attrs"],
      });
      return false;
    }

    return true;
  }

  ctx.addIssue({
    code: "custom",
    message: `Unsupported mark type "${type}"`,
    path: [...path, "type"],
  });
  return false;
};

type NodeRule = {
  allowedKeys: ReadonlySet<string>;
  allowedAttrs?: ReadonlySet<string>;
  validateAttrs?: (attrs: Record<string, unknown>) => string | null;
  allowsContent: boolean;
  allowedChildren?: ReadonlySet<string>;
  requiresText?: boolean;
  allowsMarks?: boolean;
};

const TEXT_NODE_KEYS = new Set(["type", "text", "marks"]);
const LEAF_MARK_NODE_KEYS = new Set(["type", "marks"]);
const LEAF_NODE_KEYS = new Set(["type"]);
const CONTAINER_NODE_KEYS = new Set(["type", "content"]);
const ATTR_LEAF_KEYS = new Set(["type", "attrs"]);
const ATTR_CONTAINER_KEYS = new Set(["type", "attrs", "content"]);

const BLOCK_NODE_TYPES = new Set([
  "paragraph",
  "heading",
  "blockquote",
  "bulletList",
  "orderedList",
  "codeBlock",
  "horizontalRule",
  "image",
  "gallery",
  "video",
  "embed",
  "table",
  "affiliateButton",
  "relatedArticles",
]);

const INLINE_NODE_TYPES = new Set(["text", "hardBreak", "image"]);
const TEXT_ONLY_TYPES = new Set(["text"]);
const LIST_ITEM_ONLY_TYPES = new Set(["listItem"]);
const IMAGE_ONLY_TYPES = new Set(["image"]);
const TABLE_ROW_ONLY_TYPES = new Set(["tableRow"]);
const TABLE_CELL_TYPES = new Set(["tableHeader", "tableCell"]);

const NODE_RULES: Readonly<Record<string, NodeRule>> = {
  paragraph: {
    allowedKeys: ATTR_CONTAINER_KEYS,
    allowedAttrs: new Set(["textAlign"]),
    validateAttrs: (attrs) =>
      isOptionalEnum(attrs.textAlign, TEXT_ALIGN_VALUES)
        ? null
        : 'Paragraph "textAlign" must be left, center, right, or justify',
    allowsContent: true,
    allowedChildren: INLINE_NODE_TYPES,
  },
  heading: {
    allowedKeys: ATTR_CONTAINER_KEYS,
    allowedAttrs: new Set(["level", "textAlign"]),
    validateAttrs: (attrs) => {
      if (
        typeof attrs.level !== "number" ||
        !Number.isInteger(attrs.level) ||
        attrs.level < 1 ||
        attrs.level > 6
      ) {
        return 'Heading "level" must be an integer between 1 and 6';
      }

      if (!isOptionalEnum(attrs.textAlign, TEXT_ALIGN_VALUES)) {
        return 'Heading "textAlign" must be left, center, right, or justify';
      }

      return null;
    },
    allowsContent: true,
    allowedChildren: INLINE_NODE_TYPES,
  },
  text: {
    allowedKeys: TEXT_NODE_KEYS,
    allowsContent: false,
    requiresText: true,
    allowsMarks: true,
  },
  hardBreak: {
    allowedKeys: LEAF_MARK_NODE_KEYS,
    allowsContent: false,
    allowsMarks: true,
  },
  horizontalRule: {
    allowedKeys: LEAF_NODE_KEYS,
    allowsContent: false,
  },
  blockquote: {
    allowedKeys: CONTAINER_NODE_KEYS,
    allowsContent: true,
    allowedChildren: BLOCK_NODE_TYPES,
  },
  bulletList: {
    allowedKeys: CONTAINER_NODE_KEYS,
    allowsContent: true,
    allowedChildren: LIST_ITEM_ONLY_TYPES,
  },
  orderedList: {
    allowedKeys: ATTR_CONTAINER_KEYS,
    allowedAttrs: new Set(["start"]),
    validateAttrs: (attrs) =>
      isOptionalPositiveInt(attrs.start)
        ? null
        : 'Ordered list "start" must be a positive integer',
    allowsContent: true,
    allowedChildren: LIST_ITEM_ONLY_TYPES,
  },
  listItem: {
    allowedKeys: CONTAINER_NODE_KEYS,
    allowsContent: true,
    allowedChildren: BLOCK_NODE_TYPES,
  },
  codeBlock: {
    allowedKeys: ATTR_CONTAINER_KEYS,
    allowedAttrs: new Set(["language"]),
    validateAttrs: (attrs) =>
      isOptionalString(attrs.language, 50)
        ? null
        : 'Code block "language" must be a string up to 50 characters',
    allowsContent: true,
    allowedChildren: TEXT_ONLY_TYPES,
  },
  image: {
    allowedKeys: ATTR_LEAF_KEYS,
    allowedAttrs: new Set([
      "src",
      "alt",
      "title",
      "caption",
      "alignment",
      "width",
      "height",
      "mediaAssetId",
    ]),
    validateAttrs: (attrs) => {
      if (!isSafeHttpUrl(attrs.src)) {
        return 'Image "src" must be a valid HTTP or HTTPS URL';
      }

      if (
        !isOptionalString(attrs.alt, 500) ||
        !isOptionalString(attrs.title, 500) ||
        !isOptionalString(attrs.caption, 500)
      ) {
        return "Image text attributes must be strings up to 500 characters";
      }

      if (!isOptionalEnum(attrs.alignment, MEDIA_ALIGN_VALUES)) {
        return 'Image "alignment" must be left, center, right, or full';
      }

      if (
        !isOptionalPositiveInt(attrs.width, 10000) ||
        !isOptionalPositiveInt(attrs.height, 10000)
      ) {
        return "Image dimensions must be positive integers";
      }

      if (
        attrs.mediaAssetId !== undefined &&
        attrs.mediaAssetId !== null &&
        !isUuid(attrs.mediaAssetId)
      ) {
        return 'Image "mediaAssetId" must be a valid UUID';
      }

      return null;
    },
    allowsContent: false,
  },
  gallery: {
    allowedKeys: ATTR_CONTAINER_KEYS,
    allowedAttrs: new Set(["layout", "columns"]),
    validateAttrs: (attrs) => {
      if (!isOptionalEnum(attrs.layout, GALLERY_LAYOUT_VALUES)) {
        return 'Gallery "layout" must be grid, masonry, or carousel';
      }

      if (!isOptionalPositiveInt(attrs.columns, 6)) {
        return 'Gallery "columns" must be an integer between 1 and 6';
      }

      return null;
    },
    allowsContent: true,
    allowedChildren: IMAGE_ONLY_TYPES,
  },
  video: {
    allowedKeys: ATTR_LEAF_KEYS,
    allowedAttrs: new Set([
      "src",
      "provider",
      "title",
      "caption",
      "poster",
      "width",
      "height",
    ]),
    validateAttrs: (attrs) => {
      if (!isSafeHttpUrl(attrs.src)) {
        return 'Video "src" must be a valid HTTP or HTTPS URL';
      }

      if (!isOptionalEnum(attrs.provider, VIDEO_PROVIDERS)) {
        return "Video provider is unsupported";
      }

      if (
        !isOptionalString(attrs.title, 255) ||
        !isOptionalString(attrs.caption, 500)
      ) {
        return "Video text attributes exceed maximum length";
      }

      if (
        attrs.poster !== undefined &&
        attrs.poster !== null &&
        !isSafeHttpUrl(attrs.poster)
      ) {
        return 'Video "poster" must be a valid HTTP or HTTPS URL';
      }

      if (
        !isOptionalPositiveInt(attrs.width, 10000) ||
        !isOptionalPositiveInt(attrs.height, 10000)
      ) {
        return "Video dimensions must be positive integers";
      }

      return null;
    },
    allowsContent: false,
  },
  embed: {
    allowedKeys: ATTR_LEAF_KEYS,
    allowedAttrs: new Set(["url", "provider", "title", "caption", "height"]),
    validateAttrs: (attrs) => {
      if (!isSafeHttpUrl(attrs.url)) {
        return 'Embed "url" must be a valid HTTP or HTTPS URL';
      }

      if (!isOptionalEnum(attrs.provider, EMBED_PROVIDERS)) {
        return "Embed provider is unsupported";
      }

      if (
        !isOptionalString(attrs.title, 255) ||
        !isOptionalString(attrs.caption, 500)
      ) {
        return "Embed text attributes exceed maximum length";
      }

      if (!isOptionalPositiveInt(attrs.height, 4000)) {
        return 'Embed "height" must be a positive integer up to 4000';
      }

      return null;
    },
    allowsContent: false,
  },
  table: {
    allowedKeys: CONTAINER_NODE_KEYS,
    allowsContent: true,
    allowedChildren: TABLE_ROW_ONLY_TYPES,
  },
  tableRow: {
    allowedKeys: CONTAINER_NODE_KEYS,
    allowsContent: true,
    allowedChildren: TABLE_CELL_TYPES,
  },
  tableHeader: {
    allowedKeys: ATTR_CONTAINER_KEYS,
    allowedAttrs: new Set(["colspan", "rowspan", "colwidth"]),
    validateAttrs: (attrs) => validateTableCellAttrs(attrs),
    allowsContent: true,
    allowedChildren: BLOCK_NODE_TYPES,
  },
  tableCell: {
    allowedKeys: ATTR_CONTAINER_KEYS,
    allowedAttrs: new Set(["colspan", "rowspan", "colwidth"]),
    validateAttrs: (attrs) => validateTableCellAttrs(attrs),
    allowsContent: true,
    allowedChildren: BLOCK_NODE_TYPES,
  },
  affiliateButton: {
    allowedKeys: ATTR_LEAF_KEYS,
    allowedAttrs: new Set([
      "affiliateLinkId",
      "url",
      "label",
      "style",
      "alignment",
      "rel",
    ]),
    validateAttrs: (attrs) => {
      const hasAffiliateLinkId =
        attrs.affiliateLinkId !== undefined && attrs.affiliateLinkId !== null;
      const hasUrl = attrs.url !== undefined && attrs.url !== null;

      if (!hasAffiliateLinkId && !hasUrl) {
        return 'Affiliate button requires either "affiliateLinkId" or "url"';
      }

      if (hasAffiliateLinkId && !isUuid(attrs.affiliateLinkId)) {
        return 'Affiliate button "affiliateLinkId" must be a valid UUID';
      }

      if (hasUrl && !isSafeHttpUrl(attrs.url)) {
        return 'Affiliate button "url" must be a valid HTTP or HTTPS URL';
      }

      if (
        typeof attrs.label !== "string" ||
        attrs.label.trim().length < 1 ||
        attrs.label.length > 120
      ) {
        return 'Affiliate button "label" must be between 1 and 120 characters';
      }

      if (!isOptionalEnum(attrs.style, BUTTON_STYLE_VALUES)) {
        return 'Affiliate button "style" is unsupported';
      }

      if (!isOptionalEnum(attrs.alignment, BUTTON_ALIGN_VALUES)) {
        return 'Affiliate button "alignment" must be left, center, or right';
      }

      if (!isOptionalString(attrs.rel, 120)) {
        return 'Affiliate button "rel" must be a string up to 120 characters';
      }

      return null;
    },
    allowsContent: false,
  },
  relatedArticles: {
    allowedKeys: ATTR_LEAF_KEYS,
    allowedAttrs: new Set(["articleIds", "title", "layout"]),
    validateAttrs: (attrs) => {
      if (
        !Array.isArray(attrs.articleIds) ||
        attrs.articleIds.length < 1 ||
        attrs.articleIds.length > 12
      ) {
        return 'Related articles "articleIds" must contain between 1 and 12 UUIDs';
      }

      const uniqueIds = new Set<string>();

      for (const id of attrs.articleIds) {
        if (!isUuid(id)) {
          return 'Related articles "articleIds" must contain valid UUIDs';
        }

        if (uniqueIds.has(id as string)) {
          return 'Related articles "articleIds" cannot contain duplicates';
        }

        uniqueIds.add(id as string);
      }

      if (!isOptionalString(attrs.title, 200)) {
        return 'Related articles "title" must be a string up to 200 characters';
      }

      if (!isOptionalEnum(attrs.layout, RELATED_LAYOUT_VALUES)) {
        return 'Related articles "layout" must be grid, list, or compact';
      }

      return null;
    },
    allowsContent: false,
  },
};

const validateTableCellAttrs = (attrs: Record<string, unknown>): string | null => {
  if (
    !isOptionalPositiveInt(attrs.colspan, 20) ||
    !isOptionalPositiveInt(attrs.rowspan, 20)
  ) {
    return "Table cell colspan and rowspan must be integers between 1 and 20";
  }

  if (attrs.colwidth !== undefined && attrs.colwidth !== null) {
    if (
      !Array.isArray(attrs.colwidth) ||
      attrs.colwidth.length > 20 ||
      !attrs.colwidth.every(
        (width) =>
          typeof width === "number" && Number.isInteger(width) && width >= 1,
      )
    ) {
      return "Table cell colwidth must be an array of positive integers";
    }
  }

  return null;
};

type WalkState = {
  nodeCount: number;
};

const validateNode = (
  node: unknown,
  depth: number,
  allowedTypes: ReadonlySet<string>,
  state: WalkState,
  ctx: z.RefinementCtx,
  path: Array<string | number>,
): void => {
  state.nodeCount += 1;

  if (state.nodeCount > MAX_TIPTAP_NODES) {
    ctx.addIssue({
      code: "custom",
      message: `Document exceeds maximum allowed node count (${MAX_TIPTAP_NODES})`,
      path,
    });
    return;
  }

  if (depth > MAX_TIPTAP_DEPTH) {
    ctx.addIssue({
      code: "custom",
      message: `Document exceeds maximum nesting depth (${MAX_TIPTAP_DEPTH})`,
      path,
    });
    return;
  }

  if (!isPlainObject(node)) {
    ctx.addIssue({
      code: "custom",
      message: "Each node must be an object",
      path,
    });
    return;
  }

  const type = node.type;

  if (typeof type !== "string" || !allowedTypes.has(type)) {
    ctx.addIssue({
      code: "custom",
      message: `Node type "${String(type)}" is not allowed here`,
      path: [...path, "type"],
    });
    return;
  }

  const rule = NODE_RULES[type];

  if (!rule) {
    ctx.addIssue({
      code: "custom",
      message: `Unsupported node type "${type}"`,
      path: [...path, "type"],
    });
    return;
  }

  if (!hasOnlyKeys(node, rule.allowedKeys)) {
    ctx.addIssue({
      code: "custom",
      message: `Node "${type}" contains unsupported properties`,
      path,
    });
    return;
  }

  if (rule.requiresText) {
    if (typeof node.text !== "string") {
      ctx.addIssue({
        code: "custom",
        message: 'Text node requires a string "text" field',
        path: [...path, "text"],
      });
      return;
    }
  }

  if (node.attrs !== undefined) {
    if (!rule.allowedAttrs || !isPlainObject(node.attrs)) {
      ctx.addIssue({
        code: "custom",
        message: `Node "${type}" has invalid attributes`,
        path: [...path, "attrs"],
      });
      return;
    }

    if (!hasOnlyKeys(node.attrs, rule.allowedAttrs)) {
      ctx.addIssue({
        code: "custom",
        message: `Node "${type}" contains unsupported attributes`,
        path: [...path, "attrs"],
      });
      return;
    }

    if (rule.validateAttrs) {
      const error = rule.validateAttrs(node.attrs);

      if (error) {
        ctx.addIssue({
          code: "custom",
          message: error,
          path: [...path, "attrs"],
        });
        return;
      }
    }
  } else if (type === "heading" || type === "image" || type === "video" || type === "embed" || type === "affiliateButton" || type === "relatedArticles") {
    ctx.addIssue({
      code: "custom",
      message: `Node "${type}" requires an "attrs" object`,
      path: [...path, "attrs"],
    });
    return;
  }

  if (node.marks !== undefined) {
    if (!rule.allowsMarks || !Array.isArray(node.marks)) {
      ctx.addIssue({
        code: "custom",
        message: `Node "${type}" does not allow invalid marks`,
        path: [...path, "marks"],
      });
      return;
    }

    node.marks.forEach((mark, index) => {
      validateMark(mark, ctx, [...path, "marks", index]);
    });
  }

  if (node.content !== undefined) {
    if (!rule.allowsContent || !rule.allowedChildren || !Array.isArray(node.content)) {
      ctx.addIssue({
        code: "custom",
        message: `Node "${type}" has invalid content`,
        path: [...path, "content"],
      });
      return;
    }

    node.content.forEach((child, index) => {
      if (state.nodeCount > MAX_TIPTAP_NODES) {
        return;
      }

      validateNode(child, depth + 1, rule.allowedChildren!, state, ctx, [
        ...path,
        "content",
        index,
      ]);
    });
  }
};

export const tiptapDocumentSchema: z.ZodType<TiptapDocument> = z
  .unknown()
  .superRefine((value, ctx) => {
    if (!isPlainObject(value)) {
      ctx.addIssue({
        code: "custom",
        message: "Content must be a valid Tiptap document object",
      });
      return;
    }

    if (!hasOnlyKeys(value, CONTAINER_NODE_KEYS)) {
      ctx.addIssue({
        code: "custom",
        message: 'Tiptap document may only contain "type" and "content"',
      });
      return;
    }

    if (value.type !== "doc") {
      ctx.addIssue({
        code: "custom",
        message: 'Tiptap document "type" must be "doc"',
        path: ["type"],
      });
      return;
    }

    if (!Array.isArray(value.content)) {
      ctx.addIssue({
        code: "custom",
        message: 'Tiptap document "content" must be an array',
        path: ["content"],
      });
      return;
    }

    const state: WalkState = { nodeCount: 1 };

    value.content.forEach((child, index) => {
      if (state.nodeCount > MAX_TIPTAP_NODES) {
        return;
      }

      validateNode(child, 1, BLOCK_NODE_TYPES, state, ctx, ["content", index]);
    });
  }) as z.ZodType<TiptapDocument>;

// ============================================
// RELATION & SEO SCHEMAS
// ============================================

const articleAuthorsSchema = z
  .array(
    z
      .object({
        userId: z.uuid("Invalid author user ID"),
        role: z.enum(["PRIMARY", "CONTRIBUTOR"]),
        position: z
          .number()
          .int("Author position must be an integer")
          .min(0, "Author position must be greater than or equal to 0")
          .default(0),
      })
      .strict(),
  )
  .max(20, "Cannot assign more than 20 authors")
  .superRefine((authors, ctx) => {
    const seen = new Set<string>();
    let primaryCount = 0;

    authors.forEach((author, index) => {
      if (seen.has(author.userId)) {
        ctx.addIssue({
          code: "custom",
          message: "Duplicate author user IDs are not allowed",
          path: [index, "userId"],
        });
      }

      seen.add(author.userId);

      if (author.role === "PRIMARY") {
        primaryCount += 1;
      }
    });

    if (primaryCount !== 1) {
      ctx.addIssue({
        code: "custom",
        message: "Exactly one PRIMARY author is required when authors are provided",
      });
    }
  });

const articleCategoriesSchema = z
  .array(
    z
      .object({
        categoryId: z.uuid("Invalid category ID"),
        isPrimary: z.boolean(),
      })
      .strict(),
  )
  .max(20, "Cannot assign more than 20 categories")
  .superRefine((categories, ctx) => {
    const seen = new Set<string>();
    let primaryCount = 0;

    categories.forEach((category, index) => {
      if (seen.has(category.categoryId)) {
        ctx.addIssue({
          code: "custom",
          message: "Duplicate category IDs are not allowed",
          path: [index, "categoryId"],
        });
      }

      seen.add(category.categoryId);

      if (category.isPrimary) {
        primaryCount += 1;
      }
    });

    if (categories.length > 0 && primaryCount !== 1) {
      ctx.addIssue({
        code: "custom",
        message:
          "Exactly one primary category is required when categories are provided",
      });
    }
  });

const articleTagIdsSchema = z
  .array(z.uuid("Invalid tag ID"))
  .max(50, "Cannot assign more than 50 tags")
  .superRefine((tagIds, ctx) => {
    const seen = new Set<string>();

    tagIds.forEach((tagId, index) => {
      if (seen.has(tagId)) {
        ctx.addIssue({
          code: "custom",
          message: "Duplicate tag IDs are not allowed",
          path: [index],
        });
      }

      seen.add(tagId);
    });
  });

const seoFieldsSchema = {
  seoTitle: z
    .string()
    .trim()
    .max(255, "SEO title cannot exceed 255 characters")
    .nullable()
    .optional(),
  seoDescription: z
    .string()
    .trim()
    .max(320, "SEO description cannot exceed 320 characters")
    .nullable()
    .optional(),
  canonicalUrl: httpUrlSchema.nullable().optional(),
  noIndex: z.boolean().optional(),
  noFollow: z.boolean().optional(),
  ogTitle: z
    .string()
    .trim()
    .max(255, "OG title cannot exceed 255 characters")
    .nullable()
    .optional(),
  ogDescription: z
    .string()
    .trim()
    .max(320, "OG description cannot exceed 320 characters")
    .nullable()
    .optional(),
  ogImageUrl: httpUrlSchema.nullable().optional(),
  twitterTitle: z
    .string()
    .trim()
    .max(255, "Twitter title cannot exceed 255 characters")
    .nullable()
    .optional(),
  twitterDescription: z
    .string()
    .trim()
    .max(320, "Twitter description cannot exceed 320 characters")
    .nullable()
    .optional(),
  twitterImageUrl: httpUrlSchema.nullable().optional(),
};

// ============================================
// CREATE / UPDATE SCHEMAS
// ============================================

export const createArticleSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Article title is required")
      .max(255, "Article title cannot exceed 255 characters"),
    slug: slugSchema(300).optional(),
    excerpt: z
      .string()
      .trim()
      .max(500, "Excerpt cannot exceed 500 characters")
      .nullable()
      .optional(),
    content: tiptapDocumentSchema,
    featuredImageId: z.uuid("Invalid featured image ID").nullable().optional(),
    authors: articleAuthorsSchema.optional(),
    categories: articleCategoriesSchema.optional(),
    tagIds: articleTagIdsSchema.optional(),
    changeSummary: z
      .string()
      .trim()
      .max(500, "Change summary cannot exceed 500 characters")
      .optional(),
    ...seoFieldsSchema,
  })
  .strict();

export const updateArticleSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Article title is required")
      .max(255, "Article title cannot exceed 255 characters")
      .optional(),
    slug: slugSchema(300).optional(),
    excerpt: z
      .string()
      .trim()
      .max(500, "Excerpt cannot exceed 500 characters")
      .nullable()
      .optional(),
    content: tiptapDocumentSchema.optional(),
    featuredImageId: z.uuid("Invalid featured image ID").nullable().optional(),
    authors: articleAuthorsSchema.optional(),
    categories: articleCategoriesSchema.optional(),
    tagIds: articleTagIdsSchema.optional(),
    expectedUpdatedAt: z.iso
      .datetime({ offset: true, message: "expectedUpdatedAt must be a valid ISO timestamp" })
      .optional(),
    changeSummary: z
      .string()
      .trim()
      .max(500, "Change summary cannot exceed 500 characters")
      .optional(),
    ...seoFieldsSchema,
  })
  .strict()
  .refine(
    (data) => {
      const { expectedUpdatedAt: _expectedUpdatedAt, changeSummary: _changeSummary, ...updatable } =
        data;
      return Object.values(updatable).some((value) => value !== undefined);
    },
    {
      message: "At least one updatable field must be provided",
    },
  );

// ============================================
// QUERY SCHEMAS
// ============================================

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_DATE_PREFIX_REGEX = /^(\d{4})-(\d{2})-(\d{2})T/;

const isValidCalendarDate = (
  year: number,
  month: number,
  day: number,
): boolean => {
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day));

  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
};

const isoDateQuerySchema = (boundary: "start" | "end") =>
  z
    .string()
    .trim()
    .refine(
      (value) => {
        const dateOnlyMatch = DATE_ONLY_REGEX.exec(value);

        if (dateOnlyMatch) {
          return isValidCalendarDate(
            Number(dateOnlyMatch[1]),
            Number(dateOnlyMatch[2]),
            Number(dateOnlyMatch[3]),
          );
        }

        if (!z.iso.datetime({ offset: true }).safeParse(value).success) {
          return false;
        }

        const datetimeDateMatch = ISO_DATETIME_DATE_PREFIX_REGEX.exec(value);

        if (!datetimeDateMatch) {
          return false;
        }

        return (
          isValidCalendarDate(
            Number(datetimeDateMatch[1]),
            Number(datetimeDateMatch[2]),
            Number(datetimeDateMatch[3]),
          ) && !Number.isNaN(Date.parse(value))
        );
      },
      "Must be a valid YYYY-MM-DD date or ISO datetime with timezone offset",
    )
    .transform((value) => {
      if (DATE_ONLY_REGEX.test(value)) {
        return new Date(
          boundary === "start"
            ? `${value}T00:00:00.000Z`
            : `${value}T23:59:59.999Z`,
        );
      }

      return new Date(value);
    })
    .optional();

export const publicArticleQuerySchema = z.object({
  page: positiveQueryInt(1),
  limit: positiveQueryInt(12, 50),
  search: z.string().trim().optional(),
  categorySlug: slugSchema(150).optional(),
  tagSlug: slugSchema(120).optional(),
  authorId: z.uuid("Invalid author ID").optional(),
  sort: z.enum(["latest", "oldest", "title_asc", "title_desc"]).default("latest"),
});

export const articleQuerySchema = z
  .object({
    page: positiveQueryInt(1),
    limit: positiveQueryInt(20, 100),
    search: z.string().trim().optional(),
    status: z
      .enum([
        "DRAFT",
        "IN_REVIEW",
        "APPROVED",
        "SCHEDULED",
        "PUBLISHED",
        "ARCHIVED",
      ])
      .optional(),
    categoryId: z.uuid("Invalid category ID").optional(),
    tagId: z.uuid("Invalid tag ID").optional(),
    authorId: z.uuid("Invalid author ID").optional(),
    createdById: z.uuid("Invalid creator user ID").optional(),
    dateFrom: isoDateQuerySchema("start"),
    dateTo: isoDateQuerySchema("end"),
    sort: z
      .enum(["updated_desc", "created_desc", "published_desc", "title_asc"])
      .default("updated_desc"),
  })
  .refine(
    (data) =>
      !(data.dateFrom && data.dateTo && data.dateFrom > data.dateTo),
    {
      message: "dateFrom cannot be later than dateTo",
      path: ["dateFrom"],
    },
  );

const MEANINGFUL_LEAF_NODE_TYPES = new Set([
  "image",
  "video",
  "embed",
  "affiliateButton",
  "relatedArticles",
]);

const nodeContainsMeaningfulContent = (node: unknown): boolean => {
  if (!isPlainObject(node)) {
    return false;
  }

  if (node.type === "text") {
    return typeof node.text === "string" && node.text.trim().length > 0;
  }

  if (
    typeof node.type === "string" &&
    MEANINGFUL_LEAF_NODE_TYPES.has(node.type)
  ) {
    return true;
  }

  if (Array.isArray(node.content)) {
    return node.content.some((child) => nodeContainsMeaningfulContent(child));
  }

  return false;
};

// Reuses tiptapDocumentSchema so invalid/malformed media or embed nodes cannot pass readiness.
export const hasMeaningfulTiptapContent = (content: unknown): boolean => {
  const parsed = tiptapDocumentSchema.safeParse(content);

  if (!parsed.success) {
    return false;
  }

  return parsed.data.content.some((node) => nodeContainsMeaningfulContent(node));
};

// ============================================
// WORKFLOW & REVISION SCHEMAS
// ============================================

export const transitionArticleStatusSchema = z
  .object({
    status: z.enum([
      "DRAFT",
      "IN_REVIEW",
      "APPROVED",
      "SCHEDULED",
      "PUBLISHED",
      "ARCHIVED",
    ]),
    scheduledAt: z.iso
      .datetime({
        offset: true,
        message: "scheduledAt must be a valid ISO timestamp with timezone offset",
      })
      .optional(),
    expectedUpdatedAt: z.iso
      .datetime({
        offset: true,
        message: "expectedUpdatedAt must be a valid ISO timestamp",
      })
      .optional(),
  })
  .strict();

export const revisionQuerySchema = z.object({
  page: positiveQueryInt(1),
  limit: positiveQueryInt(20, 100),
});

export const restoreRevisionSchema = z
  .object({
    expectedUpdatedAt: z.iso
      .datetime({
        offset: true,
        message: "expectedUpdatedAt must be a valid ISO timestamp",
      })
      .optional(),
    changeSummary: z
      .string()
      .trim()
      .max(500, "Change summary cannot exceed 500 characters")
      .optional(),
  })
  .strict();

export type CreateArticleInput = z.infer<typeof createArticleSchema>;
export type UpdateArticleInput = z.infer<typeof updateArticleSchema>;
export type PublicArticleQueryInput = z.infer<typeof publicArticleQuerySchema>;
export type ArticleQueryInput = z.infer<typeof articleQuerySchema>;
export type TransitionArticleStatusInput = z.infer<
  typeof transitionArticleStatusSchema
>;
export type RevisionQueryInput = z.infer<typeof revisionQuerySchema>;
export type RestoreRevisionInput = z.infer<typeof restoreRevisionSchema>;
