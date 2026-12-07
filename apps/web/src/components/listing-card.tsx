import Image from "next/image";
import Link from "next/link";
import { Icon } from "../components/ui/icon";
import {
  faArrowLeft,
  faArrowRight,
  faLocationPin,
} from "@fortawesome/free-solid-svg-icons";
import type { Locale } from "@al-ahmadi/shared";
import type { PublicListing } from "../lib/api";
import { localizedListingText, listingSpecs } from "../lib/api";
import { getMessages } from "../lib/i18n";

export function ListingCard({
  listing,
  locale,
}: {
  listing: PublicListing;
  locale: Locale;
}) {
  const messages = getMessages(locale);
  const text = localizedListingText(listing, locale);
  const cover =
    listing.media.find((media) => media.isCover && media.kind === "image") ??
    listing.media.find((media) => media.kind === "image");
  const statusClass = `status-${listing.status}`;
  const typeLabel = messages.listings[listing.type];
  const offerLabel = messages.listings[listing.offer];
  const specs = listingSpecs(listing, locale);

  return (
    <article
      className={`listing-card ${listing.status !== "available" ? "listing-card-inactive" : ""}`}
      data-gsap-reveal
    >
      <Link
        href={`/${locale}/listings/${encodeURIComponent(listing.slug)}`}
        className="listing-card-link"
        aria-label={`${text.title} — ${typeLabel}, ${offerLabel}`}
      >
        <div className="listing-card-image">
          {cover ? (
            <Image
              src={cover.url}
              alt={text.imageAlt(cover.altAr, cover.altEn)}
              fill
              sizes="(max-width: 700px) 100vw, (max-width: 1050px) 50vw, 33vw"
              className="listing-image"
            />
          ) : (
            <span className="image-placeholder">{messages.common.noImage}</span>
          )}
          <span className={`status-badge ${statusClass}`}>
            {messages.listings[listing.status]}
          </span>
        </div>
        <div className="listing-card-content">
          <div className="listing-card-kicker">
            <span>{typeLabel}</span>
            <span className="kicker-separator" aria-hidden="true">
              ·
            </span>
            <span>{offerLabel}</span>
          </div>
          <h3>{text.title}</h3>
          <p className="listing-location">
            <Icon
              icon={faLocationPin}
              size="xs"
              className="location-icon"
              aria-hidden="true"
            />
            {listing.city}
            {listing.district ? `، ${listing.district}` : ""}
          </p>
          <div className="listing-specs">
            {specs.map((spec, index) => (
              <span key={spec.label + index} className="listing-spec">
                {spec.value} {spec.label}
              </span>
            ))}
          </div>
          <span className="listing-card-cta">
            {messages.listings.details}
            <Icon
              icon={locale === "ar" ? faArrowLeft : faArrowRight}
              size="xs"
              aria-hidden="true"
            />
          </span>
        </div>
      </Link>
      <div
        data-feature-slot="favorites"
        data-listing-slug={listing.slug}
        hidden
      />
    </article>
  );
}
