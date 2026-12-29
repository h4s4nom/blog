import { AppError } from "../../utils/app-error.js";
import {
  findManyMedia,
  findMediaById,
  updateMediaMetadata,
} from "./media.repository.js";
import type { MediaQueryInput, UpdateMediaInput } from "./media.types.js";

type MediaDetailRecord = NonNullable<Awaited<ReturnType<typeof findMediaById>>>;

export const toMediaDetail = ({ _count, ...media }: MediaDetailRecord) => ({
  ...media,
  // These counts exclude images embedded in Tiptap article content.
  referenceCounts: {
    articleFeaturedImages: _count.featuredArticles,
    authorAvatars: _count.avatarForAuthors,
    variants: _count.variants,
  },
});

export const getMediaList = async (query: MediaQueryInput) => {
  const { records, total } = await findManyMedia(query);

  return {
    media: records,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
};

export const getMediaDetails = async (id: string) => {
  const media = await findMediaById(id);

  if (!media) {
    throw new AppError("Media asset not found", 404);
  }

  return toMediaDetail(media);
};

export const updateMediaDetails = async (id: string, input: UpdateMediaInput) => {
  const result = await updateMediaMetadata(id, input);

  switch (result.kind) {
    case "updated":
      return toMediaDetail(result.media);
    case "not_found":
      throw new AppError("Media asset not found", 404);
    case "stale":
      throw new AppError(
        "Media asset was modified by another user. Please refresh and try again.",
        409,
      );
  }
};
