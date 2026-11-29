import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const report = body["csp-report"] ?? body;

    console.warn("CSP Violation:", JSON.stringify({
      "document-uri": report["document-uri"],
      "referrer": report["referrer"],
      "blocked-uri": report["blocked-uri"],
      "violated-directive": report["violated-directive"],
      "original-policy": report["original-policy"],
      "script-sample": report["script-sample"],
      "disposition": report["disposition"],
      "effective-directive": report["effective-directive"],
      "status-code": report["status-code"],
    }, null, 2));

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ received: false, error: "Invalid report" }, { status: 400 });
  }
}