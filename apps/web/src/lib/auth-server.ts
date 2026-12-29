import { cookies } from "next/headers";
import { cache } from "react";

type AuthUser = {
  id: string;
  email: string;
  name: string | null;
  role: "ADMIN" | "EDITOR" | "USER";
  preferredLocale: string;
  emailVerifiedAt: string | null;
};

function resolveApiBaseUrl(): string {
  const candidates = [
    process.env.API_INTERNAL_BASE_URL,
    process.env.NEXT_PUBLIC_API_BASE_URL,
    "http://localhost:4000",
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      return new URL(candidate).origin.replace(/\/+$/, "");
    } catch {
      // Not a valid URL, try the next candidate.
    }
  }

  return "http://localhost:4000";
}

export const getServerAuth = cache(async (): Promise<AuthUser | null> => {
  try {
    const cookieStore = await cookies();
    const base = resolveApiBaseUrl();

    const response = await fetch(`${base}/api/auth/me`, {
      headers: {
        accept: "application/json",
        cookie: cookieStore.toString(),
      },
      cache: "no-store",
    });

    if (!response.ok) return null;
    const data = (await response.json()) as {
      data: { user: AuthUser };
    };
    return data.data.user;
  } catch {
    return null;
  }
});
