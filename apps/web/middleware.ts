import { NextRequest, NextResponse } from "next/server";

const CSP_NONCE_HEADER = "x-csp-nonce";
const CSP_REPORT_ENDPOINT = "/api/csp-report";

const ADMIN_PATHS = ["/ar/admin", "/en/admin"];
const LOGIN_PATHS = ["/ar/login", "/en/login"];

async function isAuthenticated(request: NextRequest): Promise<boolean> {
  const apiBase =
    process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";
  const base = apiBase.replace(/\/+$/, "");

  try {
    const cookieHeader = request.headers.get("cookie");
    const response = await fetch(`${base}/api/auth/me`, {
      headers: {
        accept: "application/json",
        cookie: cookieHeader ?? "",
      },
      cache: "no-store",
    });
    return response.ok;
  } catch (error) {
    console.error("[Middleware] Auth check failed:", error);
    return false;
  }
}

function generateNonce(): string {
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  return Buffer.from(array).toString("base64");
}

function buildCspHeader(nonce: string): string {
  const scriptSources = ["'self'", `'nonce-${nonce}'`, "'unsafe-eval'", "https://pagead2.googlesyndication.com", "https://tpc.googlesyndication.com", "https://www.googletagservices.com", "https://adservice.google.com"];
  const connectSources = ["'self'", "https:", "https://pagead2.googlesyndication.com", "https://adservice.google.com", "https://googleads.g.doubleclick.net"];
  const frameSources = ["'self'", "https://googleads.g.doubleclick.net", "https://tpc.googlesyndication.com", "https://www.google.com", "https://ep2.adtrafficquality.google", "https://*.adtrafficquality.google"];
  const imgSources = ["'self'", "data:", "https:", "https://pagead2.googlesyndication.com", "https://www.google.com", "https://googleads.g.doubleclick.net"];
  const childSources = ["'self'", "https://googleads.g.doubleclick.net", "https://tpc.googlesyndication.com"];
  const workerSources = ["'self'"];

  if (process.env.NODE_ENV === "development") {
    connectSources.push("http://localhost:*", "http://127.0.0.1:*");
  }

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSources.join(" ")}`,
    `script-src-elem ${scriptSources.join(" ")}`,
    `script-src-attr 'none'`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imgSources.join(" ")}`,
    "font-src 'self'",
    `connect-src ${connectSources.join(" ")}`,
    `frame-src ${frameSources.join(" ")}`,
    `child-src ${childSources.join(" ")}`,
    `worker-src ${workerSources.join(" ")}`,
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "upgrade-insecure-requests",
    `report-uri ${CSP_REPORT_ENDPOINT}`,
    `report-to csp-endpoint`,
  ];

  return directives.join("; ");
}

export async function middleware(request: NextRequest) {
  const localeCookie = request.cookies.get("locale")?.value;
  const locale = localeCookie === "en" ? "en" : "ar";
  const nonce = generateNonce();
  
  const reportOnly = process.env.NODE_ENV !== "production";
  const cspHeader = buildCspHeader(nonce);
  const cspHeaderName = reportOnly ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy";

  const pathname = request.nextUrl.pathname;

  // Check admin authentication
  const isAdminPath = ADMIN_PATHS.some((path) => pathname.startsWith(path));
  const isLoginPath = LOGIN_PATHS.some((path) => pathname.startsWith(path));

  if (isAdminPath) {
    const authenticated = await isAuthenticated(request);

    if (!authenticated) {
      const loginLocale = pathname.startsWith("/ar") ? "ar" : "en";
      const loginUrl = new URL(`/${loginLocale}/login`, request.url);
      loginUrl.searchParams.set("next", pathname);
      const response = NextResponse.redirect(loginUrl);
      response.headers.set(cspHeaderName, cspHeader);
      return response;
    }
  }

  // TEMP: Force redirect for testing
  // if (isAdminPath) {
  //   const loginLocale = pathname.startsWith("/ar") ? "ar" : "en";
  //   const loginUrl = new URL(`/${loginLocale}/login`, request.url);
  //   loginUrl.searchParams.set("next", pathname);
  //   const response = NextResponse.redirect(loginUrl);
  //   response.headers.set(cspHeaderName, cspHeader);
  //   return response;
  // }

  if (isLoginPath) {
    const authenticated = await isAuthenticated(request);

    if (authenticated) {
      const loginLocale = pathname.startsWith("/ar") ? "ar" : "en";
      const next = request.nextUrl.searchParams.get("next") ?? `/${loginLocale}/admin`;
      const response = NextResponse.redirect(new URL(next, request.url));
      response.headers.set(cspHeaderName, cspHeader);
      return response;
    }
  }

  // Handle root and /admin redirects
  if (pathname === "/" || pathname === "/admin") {
    const destination = pathname === "/admin" ? `/${locale}/admin` : `/${locale}`;
    const response = NextResponse.redirect(new URL(destination, request.url));
    response.headers.set(cspHeaderName, cspHeader);
    return response;
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(CSP_NONCE_HEADER, nonce);
  requestHeaders.set(cspHeaderName, cspHeader);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set(cspHeaderName, cspHeader);
  
  if (!reportOnly) {
    response.headers.set("Report-To", JSON.stringify({
      group: "csp-endpoint",
      max_age: 10886400,
      endpoints: [{ url: CSP_REPORT_ENDPOINT }],
      include_subdomains: true,
    }));
  }

  return response;
}

export const config = {
  matcher: [
    "/",
    "/admin",
    "/:locale/:path*",
  ],
};