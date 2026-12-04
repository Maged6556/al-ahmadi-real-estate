import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { afterEach, describe, expect, it, vi } from "vitest";
import { R2Storage } from "./r2-storage.js";

const config = {
  accountId: "1234567890abcdef1234567890abcdef",
  accessKeyId: "test-access-key",
  secretAccessKey: "test-secret-key",
  bucketName: "property-images",
  publicBaseUrl: "https://images.real-domain.test/",
};

describe("R2Storage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("stores WebP bytes and returns the configured public URL", async () => {
    const client = new S3Client({ region: "auto" });
    const send = vi.spyOn(client, "send").mockResolvedValue({} as never);
    const storage = new R2Storage(config, client);
    const result = await storage.uploadImage({
      publicId: "al-ahmadi/listings/123/image",
      buffer: Buffer.from("webp"),
      width: 800,
      height: 600,
    });

    expect(send).toHaveBeenCalledWith(expect.any(PutObjectCommand));
    expect(send.mock.calls[0]?.[0].input).toMatchObject({
      Bucket: "property-images",
      Key: "al-ahmadi/listings/123/image.webp",
      ContentType: "image/webp",
      CacheControl: "public, max-age=31536000, immutable",
    });
    expect(result).toEqual({
      publicId: "al-ahmadi/listings/123/image",
      url: "https://images.real-domain.test/al-ahmadi/listings/123/image.webp",
      width: 800,
      height: 600,
    });
  });

  it("deletes the matching WebP object", async () => {
    const client = new S3Client({ region: "auto" });
    const send = vi.spyOn(client, "send").mockResolvedValue({} as never);
    const storage = new R2Storage(config, client);

    await storage.deleteImage("al-ahmadi/listings/123/image");

    expect(send).toHaveBeenCalledWith(expect.any(DeleteObjectCommand));
    expect(send.mock.calls[0]?.[0].input).toMatchObject({
      Bucket: "property-images",
      Key: "al-ahmadi/listings/123/image.webp",
    });
  });

  it("maps storage failures to a safe API error", async () => {
    const client = new S3Client({ region: "auto" });
    vi.spyOn(client, "send").mockRejectedValue(new Error("request failed"));
    const storage = new R2Storage(config, client);

    await expect(
      storage.uploadImage({
        publicId: "al-ahmadi/listings/123/image",
        buffer: Buffer.from("webp"),
        width: 800,
        height: 600,
      }),
    ).rejects.toMatchObject({
      code: "MEDIA_STORAGE_FAILED",
      statusCode: 502,
    });
  });
});
