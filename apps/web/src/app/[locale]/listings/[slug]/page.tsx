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
import { getListing, localizedListingText, listingSpecs } from "../../../../lib/api";
import { getMessages } from "../../../../lib/i18n";
import { buildListingWhatsAppUrl } from "../../../../lib/whatsapp";
import { requireLocale } from "../../../../lib/route-locale";

function getSpecIconAndUnit(
  label: string,
  locale: string,
): { icon: import("@fortawesome/fontawesome-svg-core").IconDefinition; unit?: string } {
  const labelLower = label.toLowerCase();
  const isArabic = locale === "ar";

  if (labelLower.includes("area") || labelLower.includes("المساحة")) {
    return { icon: faRulerCombined, unit: isArabic ? "م²" : "m²" };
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
  if (labelLower.includes("garden") || labelLower.includes("حديقة") || labelLower.includes("رووف") || labelLower.includes("roof")) {
    return { icon: faSeedling, unit: isArabic ? "م²" : "m²" };
  }
  if (labelLower.includes("finish") || labelLower.includes("تشطيب")) {
    return { icon: faPaintRoller };
  }
  if (labelLower.includes("private") || labelLower.includes("مدخل") || labelLower.includes("entrance")) {
    return { icon: faDoorOpen };
  }
  if (labelLower.includes("land") && labelLower.includes("area") || labelLower.includes("مساحة الأرض")) {
    return { icon: faRulerCombined, unit: isArabic ? "م²" : "m²" };
  }
  if (labelLower.includes("built") || labelLower.includes("المساحة المبنية")) {
    return { icon: faRulerCombined, unit: isArabic ? "م²" : "m²" };
  }
  if (labelLower.includes("garden") || labelLower.includes("حديقة")) {
    return { icon: faSeedling, unit: isArabic ? "م²" : "m²" };
  }
  if (labelLower.includes("pool") || labelLower.includes("سباحة") || labelLower.includes("سباحة")) {
    return { icon: faHouse };
  }
  if (labelLower.includes("garage") || labelLower.includes("مرآب") || labelLower.includes("مواقف")) {
    return { icon: faHouse };
  }
  if (labelLower.includes("unit") || labelLower.includes("وحدة")) {
    return { icon: faHouseChimney };
  }
  if (labelLower.includes("classification") || labelLower.includes("تصنيف")) {
    return { icon: faBuilding };
  }
  if (labelLower.includes("street") || labelLower.includes("شارع")) {
    return { icon: faRulerCombined, unit: isArabic ? "م" : "m" };
  }
  if (labelLower.includes("facade") || labelLower.includes("واجهة")) {
    return { icon: faRulerCombined, unit: isArabic ? "م" : "m" };
  }
  if (labelLower.includes("license") || labelLower.includes("ترخيص")) {
    return { icon: faBuilding };
  }
  if (labelLower.includes("utilities") || labelLower.includes("مرافق")) {
    return { icon: faBuilding };
  }
  if (labelLower.includes("total") && (labelLower.includes("unit") || labelLower.includes("وحدة"))) {
    return { icon: faHouse };
  }
  if (labelLower.includes("commercial") || labelLower.includes("تجاري")) {
    return { icon: faBuilding };
  }
  if (labelLower.includes("income") || labelLower.includes("عائد") || labelLower.includes("yield")) {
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

  return (
    <main id="main-content" className="page-main detail-page">
      <div className="container">
        <Link href={`/${locale}/listings`} className="back-link">
          <Icon icon={locale === "ar" ? faArrowRight : faArrowLeft} size="xs" className="back-arrow-icon" aria-hidden="true" />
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
              <Icon icon={faLocationPin} size="xs" className="location-icon" aria-hidden="true" />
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
            <article className="detail-specs rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 sm:p-8 shadow-sm">
              <p className="eyebrow text-xs font-semibold uppercase tracking-widest text-[#C89650] bg-[#C89650]/10 px-3 py-1 rounded-full inline-block">{messages.common.specifications}</p>
              <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white mt-3">{messages.common.propertyDetailsAndSpecs}</h2>
              <div className="spec-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
                {specs.map((spec) => {
                  const { icon, unit } = getSpecIconAndUnit(spec.label, locale);
                  return (
                    <div
                      key={spec.label}
                      className="spec-tile rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#142542]/60 p-4 flex items-start gap-3.5"
                    >
                      <div className="w-10 h-10 rounded-lg bg-[#0F172A] text-[#D4AF37] flex items-center justify-center shrink-0" aria-hidden="true">
                        <Icon icon={icon} size="1x" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{spec.label}</dt>
                        <dd className="text-base font-semibold text-[#0F172A] dark:text-white mt-0.5">
                          {unit ? `${spec.value} ${unit}` : spec.value}
                        </dd>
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
