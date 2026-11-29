import { cookies, headers } from "next/headers";

type AuthUser = {
  id: string;
  email: string;
  name: string | null;
  role: string;
};

export async function getServerAuth(): Promise<AuthUser | null> {
  try {
    const cookieStore = await cookies();
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    const proto = h.get("x-forwarded-proto") ?? "https";
    const origin = process.env.NEXT_PUBLIC_SITE_URL ?? `${proto}://${host}`;

    const response = await fetch(`${origin}/api/auth/me`, {
      headers: {
        accept: "application/json",
        cookie: cookieStore.toString(),
      },
      cache: "no-store",
    });

    if (!response.ok) return null;
    const data = (await response.json()) as { data: { user: AuthUser } };
    return data.data.user;
  } catch {
    return null;
  }
}
