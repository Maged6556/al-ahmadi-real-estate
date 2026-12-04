import { cookies } from "next/headers";

type AuthUser = {
  id: string;
  email: string;
  name: string | null;
  role: string;
};

function getApiBase(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (configured) return configured.replace(/\/$/, "");
  throw new Error("NEXT_PUBLIC_API_BASE_URL must be set");
}

export async function getServerAuth(): Promise<AuthUser | null> {
  try {
    const cookieStore = await cookies();
    const apiBase = getApiBase();

    const response = await fetch(`${apiBase}/api/auth/me`, {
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
