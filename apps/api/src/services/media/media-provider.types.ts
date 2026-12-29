
export type MediaProviderUploadInput = {
  buffer: Buffer;
  publicId?: string;
  overwrite?: false;
  verifyStoredContent?: true;
};

export type MediaProviderUploadResult = {
  provider: "cloudinary";
  publicId: string;
  providerAssetId: string;
  secureUrl: string;
  format: string;
  width: number;
  height: number;
  fileSize: number;
};

export type MediaProviderUploadIdentifiers = {
  publicId?: string;
  providerAssetId?: string;
};

export interface MediaProvider {
  upload(input: MediaProviderUploadInput): Promise<MediaProviderUploadResult>;
}
