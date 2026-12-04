import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { AppError } from "../../lib/app-error.js";
import type { StorageProvider } from "./storage-provider.js";

export type R2StorageConfig = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicBaseUrl: string;
};

export class R2Storage implements StorageProvider {
  private readonly client: S3Client;
  private readonly publicBaseUrl: string;

  constructor(
    private readonly config: R2StorageConfig,
    client?: S3Client,
  ) {
    this.client =
      client ??
      new S3Client({
        region: "auto",
        endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
        forcePathStyle: true,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey,
        },
      });
    this.publicBaseUrl = config.publicBaseUrl.replace(/\/+$/, "");
  }

  async uploadImage(input: {
    publicId: string;
    buffer: Buffer;
    width: number;
    height: number;
  }) {
    const key = `${input.publicId}.webp`;
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.config.bucketName,
          Key: key,
          Body: input.buffer,
          ContentType: "image/webp",
          CacheControl: "public, max-age=31536000, immutable",
        }),
      );
    } catch {
      throw new AppError(
        502,
        "MEDIA_STORAGE_FAILED",
        "The image could not be stored.",
      );
    }

    const encodedKey = key.split("/").map(encodeURIComponent).join("/");
    return {
      publicId: input.publicId,
      url: `${this.publicBaseUrl}/${encodedKey}`,
      width: input.width,
      height: input.height,
    };
  }

  async deleteImage(publicId: string) {
    try {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: this.config.bucketName,
          Key: `${publicId}.webp`,
        }),
      );
    } catch {
      throw new AppError(
        502,
        "MEDIA_STORAGE_DELETE_FAILED",
        "The image could not be removed from media storage.",
      );
    }
  }
}
