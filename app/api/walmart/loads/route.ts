import { NextRequest, NextResponse } from "next/server";

const WALMART_API = "https://wmt-freight-portal.vercel.app/api/sap/loads";

export async function GET(request: NextRequest) {
  const email = request.headers.get("x-account-email");

  if (!email) {
    return NextResponse.json(
      { error: "Missing x-account-email header" },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(WALMART_API, {
      headers: { Authorization: `Bearer ${email}` },
      cache: "no-store",
    });

    const body = await res.text();
    let data: unknown;
    try {
      data = JSON.parse(body);
    } catch {
      data = { error: body };
    }

    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Fetch failed" },
      { status: 502 }
    );
  }
}
