import { NextRequest, NextResponse } from "next/server";
import { apiUrl } from "@/lib/api";

export async function POST(req: NextRequest) {
  const res = await fetch(apiUrl("/auth/register"), {
    method: "POST", cache: "no-store", headers: { "content-type": "application/json" }, body: await req.text(),
  }).catch(() => null);
  if (!res) return NextResponse.json({ error: { message: "The booking service is unreachable" } }, { status: 502 });
  // Tokens from registration are discarded; the client signs in through NextAuth next.
  return NextResponse.json(res.ok ? { ok: true } : await res.json(), { status: res.status });
}
