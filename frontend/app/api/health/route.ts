import { NextRequest, NextResponse } from "next/server";
import { apiUrl } from "@/lib/api";
import { requestLogger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const log = requestLogger(req.headers);
  log.info("health check started");
  let api: "up" | "down" = "down";
  try {
    const res = await fetch(apiUrl("/health"), { cache: "no-store", signal: AbortSignal.timeout(3000) });
    if (res.ok) api = "up";
  } catch (err) {
    log.error({ err }, "api health probe failed");
  }
  const healthy = api === "up";
  log.info({ api }, "health check finished");
  return NextResponse.json(
    { status: healthy ? "ok" : "unhealthy", uptime: process.uptime(), timestamp: new Date().toISOString(), dependencies: { api } },
    { status: healthy ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
