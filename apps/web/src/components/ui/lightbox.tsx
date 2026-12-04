"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./icon";
import { faXmark, faChevronLeft, faChevronRight } from "@fortawesome/free-solid-svg-icons";

interface LightboxProps {
  isOpen: boolean;
  onClose: () => void;
  images: string[];
  initialIndex: number;
  altTexts?: string[];
}

export function Lightbox({
  isOpen,
  onClose,
  images,
  initialIndex,
  altTexts = [],
}: LightboxProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const modalRef = useRef<HTMLDivElement>(null);
  const previousIndexRef = useRef(initialIndex);

  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(initialIndex);
      previousIndexRef.current = initialIndex;
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen, initialIndex]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      switch (e.key) {
        case "Escape":
          onClose();
          break;
        case "ArrowLeft":
          goToPrevious();
          break;
        case "ArrowRight":
          goToNext();
          break;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const goToNext = () => {
    setCurrentIndex((prev) => (prev + 1) % images.length);
  };

  const goToPrevious = () => {
    setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const handleImageClick = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  if (!isOpen) return null;

  const currentAlt = altTexts[currentIndex] || "";

  return (
    <div
      className="lightbox-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Image gallery"
      onClick={handleBackdropClick}
    >
      <div className="lightbox-content" ref={modalRef} onClick={handleImageClick}>
        <button
          className="lightbox-close"
          onClick={onClose}
          aria-label="Close gallery"
          type="button"
        >
          <Icon icon={faXmark} size="1x" ariaHidden={true} />
        </button>

        {images.length > 1 && (
          <button
            className="lightbox-nav lightbox-prev"
            onClick={goToPrevious}
            aria-label="Previous image"
            type="button"
          >
            <Icon icon={faChevronLeft} size="1x" ariaHidden={true} />
          </button>
        )}

        <div className="lightbox-image-wrapper">
          <img
            src={images[currentIndex]}
            alt={currentAlt}
            className="lightbox-image"
            loading="lazy"
          />
        </div>

        {images.length > 1 && (
          <button
            className="lightbox-nav lightbox-next"
            onClick={goToNext}
            aria-label="Next image"
            type="button"
          >
            <Icon icon={faChevronRight} size="1x" ariaHidden={true} />
          </button>
        )}

        {images.length > 1 && (
          <div className="lightbox-counter" aria-live="polite">
            {currentIndex + 1} / {images.length}
          </div>
        )}
      </div>
    </div>
  );
}