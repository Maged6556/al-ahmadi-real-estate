import { AdminAudit } from "../../../../components/admin-audit";
import { requireLocale } from "../../../../lib/route-locale";
import { getServerAuth } from "../../../../lib/auth-server";
import { redirect } from "next/navigation";

export default async function AdminAuditPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeParam } = await params;
  const locale = requireLocale(localeParam);
  const account = await getServerAuth();

  if (!account || account.role !== "ADMIN") {
    redirect(`/${locale}/login?next=/${locale}/admin/audit`);
  }

  return <AdminAudit locale={locale} />;
}
