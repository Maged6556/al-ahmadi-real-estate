"use client";

import { useState } from "react";
import Image from "next/image";
import { Lightbox } from "./lightbox";

interface GalleryImage {
  url: string;
  altAr?: string | null;
  altEn?: string | null;
}

interface PropertyGalleryProps {
  images: GalleryImage[];
  locale: "ar" | "en";
  messages: {
    detail: {
      gallery: string;
      morePhotos: string;
    };
    common: {
      noImage: string;
    };
  };
  fallbackTitle?: string;
}

export function PropertyGallery({
  images,
  locale,
  messages,
  fallbackTitle = "",
}: PropertyGalleryProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  const imageUrls = images.map((img) => img.url);
  const altTexts = images.map((img) =>
    locale === "ar"
      ? img.altAr || fallbackTitle
      : img.altEn || fallbackTitle
  );

  const openLightbox = (index: number) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  if (images.length === 0) {
    return (
      <div className="detail-gallery" aria-label={messages.detail.gallery}>
        <div className="detail-empty-image">{messages.common.noImage}</div>
      </div>
    );
  }

  const previewImages = images.slice(0, 5);
  const hasMore = images.length > 5;
  const moreCount = images.length - 4;

  return (
    <>
      <div className="detail-gallery" aria-label={messages.detail.gallery}>
        {previewImages.map((image, index) => (
          <div
            key={image.url}
            className={`detail-gallery-image gallery-image-${Math.min(index, 4)}`}
            onClick={() => openLightbox(index)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openLightbox(index);
              }
            }}
            aria-label={
              index === 4 && hasMore
                ? messages.detail.morePhotos.replace("{count}", String(moreCount))
                : `${messages.detail.gallery} ${index + 1}`
            }
          >
            <Image
              src={image.url}
              alt={locale === "ar" ? image.altAr || "" : image.altEn || ""}
              fill
              priority={index === 0}
              sizes="(max-width: 800px) 100vw, 65vw"
              className="listing-image"
            />
            {hasMore && index === 4 && (
              <span className="gallery-more-badge">
                {messages.detail.morePhotos.replace("{count}", String(moreCount))}
              </span>
            )}
          </div>
        ))}
      </div>
      <Lightbox
        isOpen={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        images={imageUrls}
        initialIndex={lightboxIndex}
        altTexts={altTexts}
      />
    </>
  );
}