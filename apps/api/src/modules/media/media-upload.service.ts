import {
  cloudinaryProvider,
  CloudinaryContentConflictError,
  CloudinaryUploadUncertainError,
} from "../../services/media/cloudinary.provider.js";
import type { MediaProviderUploadResult } from "../../services/media/media-provider.types.js";
import { AppError } from "../../utils/app-error.js";
import {
  IMAGE_VARIANT_KEYS,
  processImageVariant,
  type ImageVariantKey,
  type SupportedImageFormat,
} from "./image-processor.js";
import {
  createReadyMediaAsset,
  findMediaById,
  findMediaByProviderKey,
  reconcileMediaVariant,
  type CreateMediaVariantInput,
} from "./media.repository.js";
import { toMediaDetail } from "./media.service.js";
import type { MediaUploadData } from "./media.upload.types.js";

const imageMimeTypes: Record<SupportedImageFormat, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

// Recovery logging must never replace the error that prompted recovery.
const logReconciliation = (
  message: string,
  details: Record<string, string | undefined>,
) => {
  try {
    console.error(message, details);
  } catch {
    // Logging is best-effort when the logging mechanism is unavailable.
  }
};

const validateProviderResult = (result: MediaProviderUploadResult) => {
  const hasText = (value: unknown): value is string =>
    typeof value === "string" && value.trim().length > 0;

  const positiveInteger = (value: unknown): value is number =>
    typeof value === "number" && Number.isSafeInteger(value) && value > 0;

  if (
    !hasText(result.publicId) ||
    !hasText(result.providerAssetId) ||
    !hasText(result.secureUrl) ||
    !hasText(result.format) ||
    !positiveInteger(result.width) ||
    !positiveInteger(result.height) ||
    !positiveInteger(result.fileSize)
  ) {
    throw new AppError("Cloudinary returned incomplete image metadata", 502);
  }
};

export type MediaVariantResult =
  | {
      variant: ImageVariantKey;
      status: "persisted";
      publicId: string;
    }
  | {
      variant: ImageVariantKey;
      status:
        | "failed"
        | "conflict"
        | "reconciliation_required"
        | "persistence_unknown";
      requestedPublicId?: string;
    };

class MediaVariantIdentityConflictError extends AppError {
  constructor() {
    super("Variant identity conflicts with original", 409);
  }
}

// Accepts validated upload data and the uploader's user ID from the caller.
export const uploadMedia = async (
  data: MediaUploadData,
  uploadedById: string,
) => {
  if (!data.file.originalname || data.file.originalname.length > 255) {
    throw new AppError("Original filename must contain 1–255 characters", 400);
  }

  // Upload the original image to Cloudinary.
  const uploaded = await cloudinaryProvider
    .upload({
      buffer: data.file.buffer,
    })
    .catch((error: unknown) => {
      if (error instanceof CloudinaryUploadUncertainError) {
        logReconciliation("Cloudinary upload outcome requires reconciliation", {
          provider: "cloudinary",
          ...error.identifiers,
          operation: "upload_outcome_unknown",
        });
      }

      throw error;
    });

  let media: Awaited<ReturnType<typeof createReadyMediaAsset>>;

  // Validate provider metadata before entering database recovery.
  validateProviderResult(uploaded);

  try {
    media = await createReadyMediaAsset({
      provider: uploaded.provider,
      publicId: uploaded.publicId,
      providerAssetId: uploaded.providerAssetId,
      originalFilename: data.file.originalname,
      mimeType: imageMimeTypes[data.image.format],
      format: uploaded.format,
      secureUrl: uploaded.secureUrl,
      width: uploaded.width,
      height: uploaded.height,
      fileSize: BigInt(uploaded.fileSize),
      uploadedById,
    });
  } catch (error) {
    // A failed transaction may have committed despite the reported error.
    let existing: Awaited<ReturnType<typeof findMediaByProviderKey>>;

    try {
      existing = await findMediaByProviderKey(
        uploaded.provider,
        uploaded.publicId,
      );
    } catch {
      logReconciliation("Media upload requires manual reconciliation", {
        provider: "cloudinary",
        providerAssetId: uploaded.providerAssetId,
        publicId: uploaded.publicId,
        operation: "database_outcome_unknown",
      });

      throw error;
    }

    if (!existing) {
      // A null read cannot prove that the original transaction will not commit.
      logReconciliation("Media upload requires manual reconciliation", {
        provider: "cloudinary",
        providerAssetId: uploaded.providerAssetId,
        publicId: uploaded.publicId,
        operation: "database_outcome_unknown_no_visible_record",
      });

      throw error;
    }

    // Never reuse a record belonging to a different provider asset.
    if (
      existing.provider !== uploaded.provider ||
      existing.publicId !== uploaded.publicId ||
      existing.providerAssetId !== uploaded.providerAssetId
    ) {
      logReconciliation("Media upload identity conflict", {
        provider: "cloudinary",
        providerAssetId: uploaded.providerAssetId,
        publicId: uploaded.publicId,
        operation: "existing_record_identity_mismatch",
      });

      throw new AppError(
        "Existing media record does not match the uploaded asset",
        409,
      );
    }

    media = existing;
  }

  const variantResults: MediaVariantResult[] = [];

  // Process one buffer at a time.
  // Image processing and provider calls never run inside a DB transaction.
  for (const variant of IMAGE_VARIANT_KEYS) {
    let processed: Awaited<ReturnType<typeof processImageVariant>>;

    try {
      processed = await processImageVariant(data.file.buffer, variant);
    } catch {
      variantResults.push({
        variant,
        status: "failed",
      });

      logReconciliation("Media variant generation failed", {
        mediaId: media.id,
        variant,
        operation: "variant_generation_failed",
      });

      continue;
    }

    const publicId = `media/${media.id}/variants/${variant}`;

    try {
      if (publicId === media.publicId) {
        throw new MediaVariantIdentityConflictError();
      }

      const uploadedVariant = await cloudinaryProvider.upload({
        buffer: processed.buffer,
        publicId,
        overwrite: false,
        verifyStoredContent: true,
      });

      try {
        validateProviderResult(uploadedVariant);

        if (
          uploadedVariant.publicId !== publicId ||
          uploadedVariant.format !== "webp" ||
          uploadedVariant.width !== processed.width ||
          uploadedVariant.height !== processed.height
        ) {
          throw new AppError(
            "Cloudinary returned unexpected variant metadata",
            502,
          );
        }
      } catch {
        logReconciliation("Media variant requires manual reconciliation", {
          mediaId: media.id,
          variant,
          publicId: uploadedVariant.publicId,
          providerAssetId: uploadedVariant.providerAssetId,
          operation: "variant_metadata_invalid",
        });

        throw new CloudinaryUploadUncertainError({
          publicId: uploadedVariant.publicId,
          providerAssetId: uploadedVariant.providerAssetId,
        });
      }

      const input: CreateMediaVariantInput = {
        variantKey: variant,
        publicId: uploadedVariant.publicId,
        secureUrl: uploadedVariant.secureUrl,
        format: uploadedVariant.format,
        width: uploadedVariant.width,
        height: uploadedVariant.height,
        fileSize: BigInt(uploadedVariant.fileSize),
        transformation: processed.transformation,
      };

      const status = await reconcileMediaVariant(media.id, input);

      if (status === "persisted") {
        variantResults.push({
          variant,
          status,
          publicId,
        });
      } else {
        variantResults.push({
          variant,
          status,
          requestedPublicId: publicId,
        });
      }

      if (status !== "persisted") {
        logReconciliation("Media variant persistence requires reconciliation", {
          mediaId: media.id,
          variant,
          publicId,
          providerAssetId: uploadedVariant.providerAssetId,
          operation: status,
        });
      }
    } catch (error) {
      const status =
        error instanceof MediaVariantIdentityConflictError ||
        error instanceof CloudinaryContentConflictError
          ? "conflict"
          : error instanceof CloudinaryUploadUncertainError
            ? "reconciliation_required"
            : "failed";

      variantResults.push({
        variant,
        status,
        requestedPublicId: publicId,
      });

      logReconciliation(
        "Media variant upload failed or requires reconciliation",
        {
          mediaId: media.id,
          variant,
          requestedPublicId: publicId,
          ...(error instanceof CloudinaryUploadUncertainError ||
          error instanceof CloudinaryContentConflictError
            ? error.identifiers
            : {}),
          operation: "variant_upload_failed_or_unknown",
        },
      );
    }
  }

  // An ambiguous commit may become visible after a later read.
  // Do not return a potentially stale pre-variant snapshot.
  let detail: ReturnType<typeof toMediaDetail> | null = null;

  if (
    !variantResults.some((result) => result.status === "persistence_unknown")
  ) {
    try {
      const current = await findMediaById(media.id);

      if (current) {
        detail = toMediaDetail(current);
      }
    } catch {
      logReconciliation("Media detail refresh failed", {
        mediaId: media.id,
        operation: "detail_unavailable",
      });
    }
  }

  return {
    mediaId: media.id,
    media: detail,
    variantResults,
  };
};
