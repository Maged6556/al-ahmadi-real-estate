import { AdminListingEditor } from "../../../../../components/admin-listing-editor";
import { requireLocale } from "../../../../../lib/route-locale";

export default async function EditAdminListingPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: localeParam, id } = await params;
  const locale = requireLocale(localeParam);

  return <AdminListingEditor locale={locale} listingId={id} />;
}
