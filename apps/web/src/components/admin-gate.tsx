"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { createContext, useContext } from "react";
import type { Locale } from "@al-ahmadi/shared";
import { adminRequest, type AdminUser } from "../lib/admin-api";
import { getMessages, localizedPath } from "../lib/i18n";
import { ThemeToggle } from "./theme-toggle";

type AdminIdentity = Pick<AdminUser, "id" | "email" | "name"> & {
  role: "ADMIN" | "EDITOR";
};

const AdminUserContext = createContext<AdminIdentity | null>(null);

export function useAdminUser() {
  return useContext(AdminUserContext);
}

export function AdminGate({
  locale,
  user,
  children,
}: {
  locale: Locale;
  user: AdminIdentity;
  children: React.ReactNode;
}) {
  const messages = getMessages(locale);
  const pathname = usePathname();
  const router = useRouter();
  const [error, setError] = useState(false);

  if (error) {
    return (
      <main className="admin-loading" role="alert">
        <p>{messages.admin.sessionError}</p>
        <button
          type="button"
          className="button button-primary"
          onClick={() => window.location.reload()}
        >
          {messages.common.tryAgain}
        </button>
      </main>
    );
  }

  return (
    <AdminUserContext.Provider value={user}>
      <div className="admin-shell" dir={locale === "ar" ? "rtl" : "ltr"}>
        <aside className="admin-sidebar">
          <div className="admin-sidebar-brand">
            <span className="brand-mark" aria-hidden="true">
              أ
            </span>
            <span>{messages.admin.title}</span>
          </div>
          <nav className="admin-nav" aria-label={messages.admin.title}>
            <Link href={`/${locale}/admin`} className="admin-nav-link">
              <span aria-hidden="true">▦</span>
              {messages.admin.dashboard}
            </Link>
            <Link href={`/${locale}/admin/listings`} className="admin-nav-link">
              <span aria-hidden="true">⌂</span>
              {messages.admin.listings}
            </Link>
            {user.role === "ADMIN" && (
              <Link href={`/${locale}/admin/audit`} className="admin-nav-link">
                <span aria-hidden="true">◷</span>
                {messages.admin.audit}
              </Link>
            )}
          </nav>
          <div className="admin-sidebar-user">
            <span className="admin-user-avatar" aria-hidden="true">
              {(user.name ?? user.email).slice(0, 1).toLocaleUpperCase()}
            </span>
            <span className="admin-user-info">
              <strong>{user.name || user.email}</strong>
              <small>{messages.admin.roles[user.role]}</small>
            </span>
            <button
              type="button"
              className="admin-logout"
              aria-label={messages.admin.logout}
              title={messages.admin.logout}
              onClick={async () => {
                try {
                  await adminRequest<void>("/api/auth/logout", {
                    method: "POST",
                    body: "{}",
                  });
                  router.replace(`/${locale}/login`);
                } catch {
                  setError(true);
                }
              }}
            >
              ↪
            </button>
          </div>
        </aside>
        <div className="admin-main">
          <header className="admin-topbar">
            <div>
              <p className="eyebrow">{messages.admin.title}</p>
              <strong>{user.name || user.email}</strong>
            </div>
            <div className="admin-top-actions">
              <ThemeToggle locale={locale} />
              <Link href={`/${locale}`} className="admin-public-link">
                {messages.admin.viewSite}
              </Link>
              <Link
                href={localizedPath(
                  locale === "ar" ? "en" : "ar",
                  pathname ?? "/admin",
                )}
                lang={locale === "ar" ? "en" : "ar"}
                className="locale-switch"
              >
                {locale === "ar" ? "English" : "العربية"}
              </Link>
            </div>
          </header>
          <main className="admin-content" id="main-content">
            {children}
          </main>
        </div>
      </div>
    </AdminUserContext.Provider>
  );
}
