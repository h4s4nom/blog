import multer from "multer";
import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/app-error.js";
import { processImage } from "../modules/media/image-processor.js";
import type { MediaUploadData } from "../modules/media/media.upload.types.js";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
    fields: 0,
    parts: 1,
  },
  fileFilter: (_req, file, callback) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      callback(new AppError("Unsupported image format.", 415));
      return;
    }

    callback(null, true);
  },
}).single("file");

export function uploadSingleImage(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  upload(req, res, async (error: unknown) => {
    if (error) {
      if (error instanceof multer.MulterError) {
        if (error.code === "LIMIT_FILE_SIZE") {
          next(new AppError("Image exceeds the 10 MiB file-size limit.", 413));
          return;
        }

        if (
          error.code === "LIMIT_FILE_COUNT" ||
          error.code === "LIMIT_UNEXPECTED_FILE"
        ) {
          next(new AppError("Only one image file is allowed.", 400));
          return;
        }

        next(new AppError("Invalid multipart upload.", 400));
        return;
      }

      next(error);
      return;
    }

    if (!req.file) {
      next(new AppError("An image file is required.", 400));
      return;
    }

    try {
      const image = await processImage(req.file.buffer);

      const uploadData: MediaUploadData = {
        file: req.file,
        image,
      };

      res.locals.mediaUploadData = uploadData;

      next();
    } catch (validationError) {
      next(validationError);
    }
  });
}
