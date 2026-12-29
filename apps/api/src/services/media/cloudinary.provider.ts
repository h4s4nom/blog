import { v2 as cloudinary } from "cloudinary";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/app-error.js";
import type {
  MediaProvider,
  MediaProviderUploadIdentifiers,
  MediaProviderUploadInput,
  MediaProviderUploadResult,
} from "./media-provider.types.js";

export class CloudinaryUploadUncertainError extends AppError {
  constructor(
    public readonly identifiers: MediaProviderUploadIdentifiers = {},
  ) {
    super("Cloudinary upload outcome is uncertain", 502);
  }
}

export class CloudinaryContentConflictError extends AppError {
  constructor(public readonly identifiers: MediaProviderUploadIdentifiers) {
    super("Stored Cloudinary content differs from the generated variant", 409);
  }
}

const uploadIdentifiers = (result: unknown): MediaProviderUploadIdentifiers => {
  if (typeof result !== "object" || result === null) {
    return {};
  }

  const publicId = "public_id" in result ? result.public_id : undefined;
  const assetId = "asset_id" in result ? result.asset_id : undefined;

  return {
    ...(typeof publicId === "string" && publicId.trim() && { publicId }),
    ...(typeof assetId === "string" &&
      assetId.trim() && { providerAssetId: assetId }),
  };
};

let initialized = false;

const initializeCloudinary = () => {
  if (initialized) return;

  const { cloudName, apiKey, apiSecret } = env.cloudinary;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new AppError("Cloudinary is not configured", 503);
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });

  initialized = true;
};

const validateCloudinarySecureUrl = (value: unknown): string => {
  if (typeof value !== "string" || !value.trim()) {
    throw new CloudinaryUploadUncertainError();
  }

  try {
    const url = new URL(value);
    const cloudName = env.cloudinary.cloudName;

    if (
      url.protocol !== "https:" ||
      url.hostname !== "res.cloudinary.com" ||
      url.port !== "" ||
      url.username !== "" ||
      url.password !== "" ||
      url.search !== "" ||
      url.hash !== "" ||
      !cloudName
    ) {
      throw new Error("Invalid Cloudinary URL");
    }

    const segments = url.pathname.split("/").filter(Boolean);

    if (
      segments.length < 4 ||
      decodeURIComponent(segments[0]) !== cloudName ||
      segments[1] !== "image" ||
      segments[2] !== "upload"
    ) {
      throw new Error("Unexpected Cloudinary URL path");
    }

    return url.toString();
  } catch {
    throw new CloudinaryUploadUncertainError();
  }
};

const downloadStoredContent = async (
  secureUrl: string,
  expectedLength: number,
): Promise<Buffer> => {
  const controller = new AbortController();
  const timeout = AbortSignal.timeout(15_000);

  try {
    const response = await fetch(secureUrl, {
      signal: AbortSignal.any([controller.signal, timeout]),
      redirect: "error",
    });

    if (!response.ok || !response.body) {
      throw new Error("Unable to read stored image");
    }

    const contentLength = response.headers.get("content-length");

    if (contentLength !== null) {
      if (!/^\d+$/.test(contentLength)) {
        throw new Error("Invalid response content length");
      }

      const declaredLength = Number(contentLength);

      if (
        !Number.isSafeInteger(declaredLength) ||
        declaredLength > expectedLength
      ) {
        throw new Error("Stored image exceeds expected size");
      }
    }

    const reader = response.body.getReader();
    const chunks: Buffer[] = [];
    let totalBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) break;
        if (!value) continue;

        totalBytes += value.byteLength;

        if (totalBytes > expectedLength) {
          await reader.cancel();
          throw new Error("Stored image exceeds expected size");
        }

        chunks.push(Buffer.from(value));
      }
    } finally {
      reader.releaseLock();
    }

    return Buffer.concat(chunks, totalBytes);
  } finally {
    controller.abort();
  }
};

const verifyExistingAsset = async (
  input: MediaProviderUploadInput,
): Promise<MediaProviderUploadResult> => {
  const requestedPublicId = input.publicId;

  if (!requestedPublicId) {
    throw new CloudinaryUploadUncertainError();
  }

  let resource: unknown;

  try {
    resource = await cloudinary.api.resource(requestedPublicId, {
      resource_type: "image",
    });
  } catch {
    throw new CloudinaryUploadUncertainError({
      publicId: requestedPublicId,
    });
  }

  if (typeof resource !== "object" || resource === null) {
    throw new CloudinaryUploadUncertainError({
      publicId: requestedPublicId,
    });
  }

  const publicId = "public_id" in resource ? resource.public_id : undefined;
  const assetId = "asset_id" in resource ? resource.asset_id : undefined;
  const secureUrl = "secure_url" in resource ? resource.secure_url : undefined;
  const format = "format" in resource ? resource.format : undefined;
  const width = "width" in resource ? resource.width : undefined;
  const height = "height" in resource ? resource.height : undefined;
  const fileSize = "bytes" in resource ? resource.bytes : undefined;

  const identifiers: MediaProviderUploadIdentifiers = {
    publicId: requestedPublicId,
    ...(typeof assetId === "string" &&
      assetId.trim() && { providerAssetId: assetId }),
  };

  if (
    publicId !== requestedPublicId ||
    typeof assetId !== "string" ||
    !assetId.trim() ||
    typeof format !== "string" ||
    !format.trim() ||
    typeof width !== "number" ||
    !Number.isSafeInteger(width) ||
    width <= 0 ||
    typeof height !== "number" ||
    !Number.isSafeInteger(height) ||
    height <= 0 ||
    typeof fileSize !== "number" ||
    !Number.isSafeInteger(fileSize) ||
    fileSize <= 0
  ) {
    throw new CloudinaryUploadUncertainError(identifiers);
  }

  let validatedUrl: string;

  try {
    validatedUrl = validateCloudinarySecureUrl(secureUrl);

    const stored = await downloadStoredContent(
      validatedUrl,
      input.buffer.length,
    );

    if (!stored.equals(input.buffer)) {
      throw new CloudinaryContentConflictError(identifiers);
    }
  } catch (error) {
    if (error instanceof CloudinaryContentConflictError) {
      throw error;
    }

    throw new CloudinaryUploadUncertainError(identifiers);
  }

  return {
    provider: "cloudinary",
    publicId,
    providerAssetId: assetId,
    secureUrl: validatedUrl,
    format,
    width,
    height,
    fileSize,
  };
};

const upload = async (
  input: MediaProviderUploadInput,
): Promise<MediaProviderUploadResult> => {
  initializeCloudinary();

  try {
    let uploaded: MediaProviderUploadResult;
    let existingAssetVerified = false;

    try {
      uploaded = await new Promise<MediaProviderUploadResult>(
        (resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            {
              resource_type: "image",
              ...(input.publicId !== undefined && {
                public_id: input.publicId,
              }),
              ...(input.overwrite !== undefined && {
                overwrite: input.overwrite,
              }),
            },
            (error, result) => {
              if (error || !result) {
                reject(
                  new CloudinaryUploadUncertainError({
                    ...uploadIdentifiers(error),
                    ...uploadIdentifiers(result),
                  }),
                );
                return;
              }

              const identifiers = uploadIdentifiers(result);

              const assetId: unknown = result.asset_id;
              const publicId: unknown = result.public_id;
              const format: unknown = result.format;
              const secureUrl: unknown = result.secure_url;
              const width: unknown = result.width;
              const height: unknown = result.height;
              const fileSize: unknown = result.bytes;

              if (
                typeof assetId !== "string" ||
                !assetId.trim() ||
                typeof publicId !== "string" ||
                !publicId.trim() ||
                typeof format !== "string" ||
                !format.trim() ||
                typeof width !== "number" ||
                !Number.isSafeInteger(width) ||
                width <= 0 ||
                typeof height !== "number" ||
                !Number.isSafeInteger(height) ||
                height <= 0 ||
                typeof fileSize !== "number" ||
                !Number.isSafeInteger(fileSize) ||
                fileSize <= 0
              ) {
                reject(new CloudinaryUploadUncertainError(identifiers));
                return;
              }

              let validatedUrl: string;

              try {
                validatedUrl = validateCloudinarySecureUrl(secureUrl);
              } catch {
                reject(new CloudinaryUploadUncertainError(identifiers));
                return;
              }

              resolve({
                provider: "cloudinary",
                publicId,
                providerAssetId: assetId,
                secureUrl: validatedUrl,
                format,
                width,
                height,
                fileSize,
              });
            },
          );

          stream.on("error", (error: unknown) => {
            reject(
              new CloudinaryUploadUncertainError(uploadIdentifiers(error)),
            );
          });

          stream.end(input.buffer);
        },
      );
    } catch (error) {
      if (
        error instanceof CloudinaryUploadUncertainError &&
        input.publicId !== undefined &&
        input.overwrite === false &&
        input.verifyStoredContent === true
      ) {
        uploaded = await verifyExistingAsset(input);
        existingAssetVerified = true;
      } else {
        throw error;
      }
    }

    if (input.verifyStoredContent && !existingAssetVerified) {
      const identifiers = {
        publicId: uploaded.publicId,
        providerAssetId: uploaded.providerAssetId,
      };

      let stored: Buffer;

      try {
        const validatedUrl = validateCloudinarySecureUrl(uploaded.secureUrl);

        stored = await downloadStoredContent(validatedUrl, input.buffer.length);
      } catch {
        throw new CloudinaryUploadUncertainError(identifiers);
      }

      if (!stored.equals(input.buffer)) {
        throw new CloudinaryContentConflictError(identifiers);
      }
    }

    return uploaded;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new CloudinaryUploadUncertainError();
  }
};

export const cloudinaryProvider: MediaProvider = {
  upload,
};
