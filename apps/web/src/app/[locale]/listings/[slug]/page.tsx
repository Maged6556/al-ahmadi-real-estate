import Image from "next/image";
import Link from "next/link";
import { Icon } from "../../../../components/ui/icon";
import {
  faArrowLeft,
  faArrowRight,
  faCheck,
  faLocationPin,
  faBed,
  faBath,
  faBuilding,
  faHouseChimney,
  faSeedling,
  faPaintRoller,
  faDoorOpen,
  faRulerCombined,
  faHouse,
} from "@fortawesome/free-solid-svg-icons";
import { faWhatsapp } from "@fortawesome/free-brands-svg-icons";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getListing,
  localizedListingText,
  listingSpecs,
} from "../../../../lib/api";
import { getMessages } from "../../../../lib/i18n";
import { getCspNonce } from "../../../../lib/csp";
import { buildListingWhatsAppUrl } from "../../../../lib/whatsapp";
import { requireLocale } from "../../../../lib/route-locale";

function getSpecIconAndUnit(label: string): {
  icon: import("@fortawesome/fontawesome-svg-core").IconDefinition;
} {
  const labelLower = label.toLowerCase();

  if (labelLower.includes("area") || labelLower.includes("المساحة")) {
    return { icon: faRulerCombined };
  }
  if (labelLower.includes("bed") || labelLower.includes("غرف")) {
    return { icon: faBed };
  }
  if (labelLower.includes("bath") || labelLower.includes("حمام")) {
    return { icon: faBath };
  }
  if (labelLower.includes("floor") || labelLower.includes("الطابق")) {
    return { icon: faBuilding };
  }
  if (labelLower.includes("unit sub") || labelLower.includes("نوع الوحدة")) {
    return { icon: faHouseChimney };
  }
  if (
    labelLower.includes("garden") ||
    labelLower.includes("حديقة") ||
    labelLower.includes("رووف") ||
    labelLower.includes("roof")
  ) {
    return { icon: faSeedling };
  }
  if (labelLower.includes("finish") || labelLower.includes("تشطيب")) {
    return { icon: faPaintRoller };
  }
  if (
    labelLower.includes("private") ||
    labelLower.includes("مدخل") ||
    labelLower.includes("entrance")
  ) {
    return { icon: faDoorOpen };
  }
  if (
    (labelLower.includes("land") && labelLower.includes("area")) ||
    labelLower.includes("مساحة الأرض")
  ) {
    return { icon: faRulerCombined };
  }
  if (labelLower.includes("built") || labelLower.includes("المساحة المبنية")) {
    return { icon: faRulerCombined };
  }
  if (labelLower.includes("garden") || labelLower.includes("حديقة")) {
    return { icon: faSeedling };
  }
  if (
    labelLower.includes("pool") ||
    labelLower.includes("سباحة") ||
    labelLower.includes("سباحة")
  ) {
    return { icon: faHouse };
  }
  if (
    labelLower.includes("garage") ||
    labelLower.includes("مرآب") ||
    labelLower.includes("مواقف")
  ) {
    return { icon: faHouse };
  }
  if (labelLower.includes("unit") || labelLower.includes("وحدة")) {
    return { icon: faHouseChimney };
  }
  if (labelLower.includes("classification") || labelLower.includes("تصنيف")) {
    return { icon: faBuilding };
  }
  if (labelLower.includes("street") || labelLower.includes("شارع")) {
    return { icon: faRulerCombined };
  }
  if (labelLower.includes("facade") || labelLower.includes("واجهة")) {
    return { icon: faRulerCombined };
  }
  if (labelLower.includes("license") || labelLower.includes("ترخيص")) {
    return { icon: faBuilding };
  }
  if (labelLower.includes("utilities") || labelLower.includes("مرافق")) {
    return { icon: faBuilding };
  }
  if (
    labelLower.includes("total") &&
    (labelLower.includes("unit") || labelLower.includes("وحدة"))
  ) {
    return { icon: faHouse };
  }
  if (labelLower.includes("commercial") || labelLower.includes("تجاري")) {
    return { icon: faBuilding };
  }
  if (
    labelLower.includes("income") ||
    labelLower.includes("عائد") ||
    labelLower.includes("yield")
  ) {
    return { icon: faBuilding };
  }
  if (labelLower.includes("status") || labelLower.includes("حالة")) {
    return { icon: faBuilding };
  }
  if (labelLower.includes("level") || labelLower.includes("مستوى")) {
    return { icon: faBuilding };
  }
  return { icon: faHouse };
}

export const revalidate = 300;

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: localeParam, slug } = await params;
  const locale = requireLocale(localeParam);
  const listing = await getListing(slug);
  if (!listing) {
    const messages = getMessages(locale);
    return {
      title: messages.detail.notFound,
    };
  }
  const text = localizedListingText(listing, locale);
  const image = listing.media.find((item) => item.isCover)?.url;
  return {
    title: text.title,
    description: text.description.slice(0, 160),
    alternates: {
      canonical: `/${locale}/listings/${encodeURIComponent(listing.slug)}`,
      languages: {
        ar: `/ar/listings/${encodeURIComponent(listing.slug)}`,
        en: `/en/listings/${encodeURIComponent(listing.slug)}`,
      },
    },
    openGraph: {
      type: "article",
      title: text.title,
      description: text.description.slice(0, 160),
      images: image ? [{ url: image, alt: text.title }] : undefined,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: text.title,
      description: text.description.slice(0, 160),
      images: image ? [image] : undefined,
    },
  };
}

export default async function ListingDetailPage({ params }: Props) {
  const { locale: localeParam, slug } = await params;
  const locale = requireLocale(localeParam);
  const messages = getMessages(locale);
  const listing = await getListing(slug);
  if (!listing) notFound();
  const cspNonce = await getCspNonce();

  const text = localizedListingText(listing, locale);
  const specs = listingSpecs(listing, locale);
  const images = listing.media.filter((item) => item.kind === "image");
  const video = listing.media.find((item) => item.kind === "video");
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const listingUrl = new URL(
    `/${locale}/listings/${encodeURIComponent(listing.slug)}`,
    siteUrl,
  ).toString();
  const whatsappUrl = buildListingWhatsAppUrl(listing, locale, listingUrl);
  const statusLabel = messages.listings[listing.status];
  const offerLabel = messages.listings[listing.offer];
  const typeLabel = messages.listings[listing.type];
  const structuredListing = {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: text.title,
    description: text.description,
    url: listingUrl,
    datePosted: listing.publishedAt ?? undefined,
    image: images.map((image) => image.url),
    about: {
      "@type": "Place",
      name: text.title,
      address: {
        "@type": "PostalAddress",
        addressLocality: listing.city,
        addressRegion: listing.district ?? undefined,
        addressCountry: "EG",
      },
      additionalProperty: [
        { "@type": "PropertyValue", name: "propertyType", value: typeLabel },
        { "@type": "PropertyValue", name: "offerType", value: offerLabel },
        ...(listing.areaSqm !== null
          ? [{ "@type": "PropertyValue", name: "areaSqm", value: listing.areaSqm }]
          : []),
        ...(listing.bedrooms !== null
          ? [{ "@type": "PropertyValue", name: "bedrooms", value: listing.bedrooms }]
          : []),
      ],
    },
  };

  return (
    <main id="main-content" className="page-main detail-page">
      <div className="container">
        <script
          type="application/ld+json"
          nonce={cspNonce}
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredListing).replace(/</g, "\\u003c"),
          }}
        />
        <Link href={`/${locale}/listings`} className="back-link">
          <Icon
            icon={locale === "ar" ? faArrowRight : faArrowLeft}
            size="xs"
            className="back-arrow-icon"
            aria-hidden="true"
          />
          {messages.detail.back}
        </Link>

        <section className="detail-layout">
          <div className="detail-media">
            <div
              className="detail-gallery"
              aria-label={messages.detail.gallery}
            >
              {images.length > 0 ? (
                images.slice(0, 5).map((image, index) => (
                  <div
                    key={image.url}
                    className={`detail-gallery-image gallery-image-${Math.min(index, 4)}`}
                  >
                    <Image
                      src={image.url}
                      alt={text.imageAlt(image.altAr, image.altEn)}
                      fill
                      priority={index === 0}
                      sizes="(max-width: 800px) 100vw, 65vw"
                      className="listing-image"
                    />
                    {images.length > 5 && index === 4 && (
                      <span className="gallery-more-badge">
                        {messages.detail.morePhotos.replace(
                          "{count}",
                          String(images.length - 4),
                        )}
                      </span>
                    )}
                  </div>
                ))
              ) : (
                <div className="detail-empty-image">
                  {messages.common.noImage}
                </div>
              )}
            </div>
            {video && (
              <video
                className="detail-video"
                controls
                preload="none"
                aria-label={text.title}
              >
                <source src={video.url} />
              </video>
            )}
          </div>

          <aside className="detail-summary">
            <div className="detail-badges">
              <span className={`status-badge status-${listing.status}`}>
                {statusLabel}
              </span>
              <span className="type-badge">{offerLabel}</span>
            </div>
            <p className="detail-code">
              {messages.common.listingCode} {listing.code}
            </p>
            <h1>{text.title}</h1>
            <p className="detail-location">
              <Icon
                icon={faLocationPin}
                size="xs"
                className="location-icon"
                aria-hidden="true"
              />
              {listing.city}
              {listing.district ? `، ${listing.district}` : ""}
            </p>
            <div className="detail-summary-rule" />
            <div className="detail-meta">
              <span>{typeLabel}</span>
              <span>{offerLabel}</span>
              {listing.areaSqm !== null && (
                <span>
                  {listing.areaSqm} {messages.listings.area}
                </span>
              )}
              {listing.bedrooms !== null && (
                <span>
                  {listing.bedrooms} {messages.listings.bedrooms}
                </span>
              )}
              {listing.bathrooms !== null && (
                <span>
                  {listing.bathrooms} {messages.listings.bathrooms}
                </span>
              )}
            </div>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="button button-whatsapp detail-contact"
            >
              <span aria-hidden="true">
                <Icon icon={faWhatsapp} size="1x" />
              </span>
              {listing.status === "available"
                ? messages.detail.whatsappAvailable
                : messages.detail.whatsappUnavailable}
            </a>
            <p className="detail-contact-note">{messages.detail.similar}</p>
          </aside>
        </section>

        <section className="detail-content-grid">
          <article className="detail-description">
            <p className="eyebrow">{messages.listings.details}</p>
            <h2>{text.title}</h2>
            <p className="description-copy">{text.description}</p>
            {listing.features.length > 0 && (
              <div className="detail-features">
                <h3>{messages.detail.features}</h3>
                <ul>
                  {listing.features.map((feature) => (
                    <li key={feature}>
                      <span className="feature-check" aria-hidden="true">
                        <Icon icon={faCheck} size="xs" />
                      </span>
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </article>
          <aside className="location-card">
            <p className="eyebrow">{messages.detail.location}</p>
            <div className="location-visual" aria-hidden="true">
              <span className="location-pin">
                <Icon icon={faLocationPin} size="1x" />
              </span>
              <span className="location-circle" />
              <span className="location-line location-line-one" />
              <span className="location-line location-line-two" />
            </div>
            <h3>{listing.city}</h3>
            <p>
              {listing.district
                ? `${listing.district} · ${messages.detail.addressPrivate}`
                : messages.detail.addressPrivate}
            </p>
          </aside>
          {specs.length > 0 && (
            <article className="detail-specs-section" dir="rtl">
              <div className="detail-specs-header">
                <p className="eyebrow text-xs font-semibold uppercase tracking-widest text-[#C89650] bg-[#C89650]/10 px-3 py-1 rounded-full inline-block">
                  {messages.common.specifications}
                </p>
                <h2 className="text-xl sm:text-2xl font-bold text-white mt-3">
                  {messages.common.propertyDetailsAndSpecs}
                </h2>
              </div>
              <div className="detail-specs-grid">
                {specs.map((spec) => {
                  const { icon } = getSpecIconAndUnit(spec.label);
                  return (
                    <div key={spec.label} className="detail-spec-card">
                      <div className="detail-spec-icon" aria-hidden="true">
                        <Icon icon={icon} size="1x" />
                      </div>
                      <div className="detail-spec-body">
                        <dt className="detail-spec-label">{spec.label}</dt>
                        <dd className="detail-spec-value">{spec.value}</dd>
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>
          )}
        </section>
      </div>
    </main>
  );
}
