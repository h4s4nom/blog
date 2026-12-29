import type { z } from "zod";
import type { mediaQuerySchema, updateMediaSchema } from "./media.validation.js";

export type MediaQueryInput = z.infer<typeof mediaQuerySchema>;
export type UpdateMediaInput = z.infer<typeof updateMediaSchema>;
