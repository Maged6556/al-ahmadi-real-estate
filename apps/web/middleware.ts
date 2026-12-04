import { NextRequest, NextResponse } from "next/server";

const CSP_NONCE_HEADER = "x-csp-nonce";
const CSP_REPORT_ENDPOINT = "/api/csp-report";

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
  const childSources = ["'self'", "https://googleads.doubleclick.net", "https://tpc.googlesyndication.com"];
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

  // Skip auth pages - let them render without middleware redirects
  const isAuthPath = ["/ar/login", "/en/login", "/ar/register", "/en/register", "/ar/verify-email", "/en/verify-email", "/ar/forgot-password", "/en/forgot-password", "/ar/reset-password", "/en/reset-password"].some(p => pathname.startsWith(p));
  if (isAuthPath) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set(CSP_NONCE_HEADER, nonce);
    requestHeaders.set(cspHeaderName, cspHeader);
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set(cspHeaderName, cspHeader);
    return response;
  }

  // Handle root and /admin redirects only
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
    "/ar/:path*",
    "/en/:path*",
  ],
};