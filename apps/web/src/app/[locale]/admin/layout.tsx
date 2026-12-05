import { AdminGate } from "../../../components/admin-gate";
import { requireLocale } from "../../../lib/route-locale";
import { getServerAuth } from "../../../lib/auth-server";
import { redirect } from "next/navigation";

export default async function AdminLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale: localeParam } = await params;
  const locale = requireLocale(localeParam);
  const account = await getServerAuth();

  if (!account) {
    redirect(`/${locale}/login?next=/${locale}/admin`);
  }
  if (account.role !== "ADMIN" && account.role !== "EDITOR") {
    redirect(`/${locale}/login?next=/${locale}/admin`);
  }

  const adminUser = {
    id: account.id,
    email: account.email,
    name: account.name,
    role: account.role as "ADMIN" | "EDITOR",
  };

  return (
    <AdminGate locale={locale} user={adminUser}>
      {children}
    </AdminGate>
  );
}
