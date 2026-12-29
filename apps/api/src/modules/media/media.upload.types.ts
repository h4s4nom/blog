import type { ProcessedImageMetadata } from "./image-processor.js";

export type MediaUploadData = {
  file: Express.Multer.File;
  image: ProcessedImageMetadata;
};
