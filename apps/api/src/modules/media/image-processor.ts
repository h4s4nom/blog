import sharp from "sharp";
import { AppError } from "../../utils/app-error.js";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_WIDTH = 8192;
const MAX_HEIGHT = 8192;
const MAX_PIXELS = 40_000_000;

const ALLOWED_FORMATS = ["jpeg", "png", "webp"] as const;

export type SupportedImageFormat = (typeof ALLOWED_FORMATS)[number];

export interface ProcessedImageMetadata {
  format: SupportedImageFormat;
  width: number;
  height: number;
  size: number;
}

function isSupportedImageFormat(
  format: string | undefined,
): format is SupportedImageFormat {
  return ALLOWED_FORMATS.some(
    (allowedFormat) => allowedFormat === format,
  );
}

async function inspectImage(
  buffer: Buffer,
) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError("Invalid or empty image file.", 400);
  }

  if (buffer.length > MAX_FILE_SIZE) {
    throw new AppError("Image exceeds the 10 MiB file-size limit.", 413);
  }

  try {
    const image = sharp(buffer, {
      animated: true,
      failOn: "error",
      limitInputPixels: MAX_PIXELS,
    });

    const metadata = await image.metadata();

    if (!isSupportedImageFormat(metadata.format)) {
      throw new AppError("Unsupported image format.", 415);
    }

    if (
      !metadata.width ||
      !metadata.height ||
      !Number.isInteger(metadata.width) ||
      !Number.isInteger(metadata.height)
    ) {
      throw new AppError("Invalid image dimensions.", 400);
    }

    if ((metadata.pages ?? 1) > 1) {
      throw new AppError("Animated images are not supported.", 415);
    }

    if (metadata.width > MAX_WIDTH || metadata.height > MAX_HEIGHT) {
      throw new AppError("Image dimensions exceed the allowed limit.", 413);
    }

    if (metadata.width * metadata.height > MAX_PIXELS) {
      throw new AppError("Image exceeds the 40-megapixel limit.", 413);
    }

    return {
      image,
      metadata: {
        format: metadata.format,
        width: metadata.width,
        height: metadata.height,
        size: buffer.length,
      },
      orientation: metadata.orientation,
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError("Invalid, corrupted or unsupported image.", 400);
  }
}

export async function processImage(buffer: Buffer): Promise<ProcessedImageMetadata> {
  const { image, metadata } = await inspectImage(buffer);
  try {
    // Force actual decoding rather than relying only on metadata.
    await image.toBuffer();
    return metadata;
  } catch {
    throw new AppError("Invalid, corrupted or unsupported image.", 400);
  }
}

export const IMAGE_VARIANT_KEYS = ["thumbnail", "card", "content"] as const;
export type ImageVariantKey = (typeof IMAGE_VARIANT_KEYS)[number];

export type ProcessedImageVariant = {
  buffer: Buffer;
  format: "webp";
  width: number;
  height: number;
  size: number;
  transformation: {
    format: "webp";
    quality: 82;
    fit: "cover" | "inside";
    position?: "centre";
    targetWidth: number;
    targetHeight?: number;
    withoutEnlargement: true;
    autoOrient: true;
  };
};

export async function processImageVariant(
  buffer: Buffer,
  key: ImageVariantKey,
): Promise<ProcessedImageVariant> {
  const { image, metadata, orientation } = await inspectImage(buffer);
  const swapped = orientation !== undefined && orientation >= 5 && orientation <= 8;
  const width = swapped ? metadata.height : metadata.width;
  const height = swapped ? metadata.width : metadata.height;
  const targetWidth = key === "thumbnail" ? 320 : key === "card" ? 640 : 1440;
  const targetHeight = key === "thumbnail" ? 320 : key === "card" ? 480 : undefined;

  try {
    const oriented = image.rotate();
    const resized = targetHeight === undefined
      ? oriented.resize({ width: targetWidth, withoutEnlargement: true })
      : (() => {
          const scale = Math.min(1, width / targetWidth, height / targetHeight);
          const outputWidth = Math.max(1, Math.floor(targetWidth * scale));
          const outputHeight = Math.max(1, Math.floor(targetHeight * scale));
          return oriented.resize(outputWidth, outputHeight, {
            fit: "cover", position: "centre", withoutEnlargement: true,
          });
        })();
    // Sharp strips metadata by default when no metadata-retention option is used.
    const { data, info } = await resized.webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    if (info.format !== "webp" || !info.width || !info.height || !data.length) {
      throw new Error("Invalid variant output");
    }
    return {
      buffer: data, format: "webp", width: info.width, height: info.height, size: data.length,
      transformation: {
        format: "webp", quality: 82, fit: targetHeight === undefined ? "inside" : "cover",
        ...(targetHeight !== undefined && { position: "centre" as const, targetHeight }),
        targetWidth, withoutEnlargement: true, autoOrient: true,
      },
    };
  } catch {
    throw new AppError("Unable to generate image variant.", 400);
  }
}
