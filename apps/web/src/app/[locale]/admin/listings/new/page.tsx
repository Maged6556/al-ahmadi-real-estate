import { AdminListingEditor } from "../../../../../components/admin-listing-editor";
import { requireLocale } from "../../../../../lib/route-locale";
import { getServerAuth } from "../../../../../lib/auth-server";
import { redirect } from "next/navigation";

export default async function NewAdminListingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeParam } = await params;
  const locale = requireLocale(localeParam);
  const account = await getServerAuth();

  if (!account || (account.role !== "ADMIN" && account.role !== "EDITOR")) {
    redirect(`/${locale}/login?next=/${locale}/admin/listings/new`);
  }

  return <AdminListingEditor locale={locale} />;
}
