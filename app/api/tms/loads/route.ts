import { NextRequest, NextResponse } from "next/server";
import type { TmsLoad } from "@/lib/types";

const TMS_API = "https://shv-logistics-tms.vercel.app/api/sor/loads";

export async function POST(request: NextRequest) {
  const email = request.headers.get("x-account-email");

  if (!email) {
    return NextResponse.json(
      { error: "Missing x-account-email header" },
      { status: 400 }
    );
  }

  let payload: { loads?: TmsLoad[]; load?: TmsLoad };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const res = await fetch(TMS_API, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${email}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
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
      { error: err instanceof Error ? err.message : "Push failed" },
      { status: 502 }
    );
  }
}
