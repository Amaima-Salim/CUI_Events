import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { apiUrl } from "@/lib/api";
import { findRule } from "@/lib/access";
import { requestLogger } from "@/lib/logger";

const fail = (status: number, message: string) => NextResponse.json({ error: { message } }, { status });

/** Backend-for-frontend: checks the role on the server, then attaches the access token. */
async function handle(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const log = requestLogger(req.headers);
  const path = (await params).path.join("/");
  const rule = findRule(req.method, path);
  if (!rule) return fail(404, "Not found");

  const token = await getToken({ req });
  if (rule !== "public") {
    if (!token) return fail(401, "Please log in");
    if (!rule.includes(token.role)) {
      log.warn({ path, role: token.role }, "forbidden");
      return fail(403, "Your role cannot do this");
    }
  }
  const forward = new Headers({ "x-correlation-id": req.headers.get("x-correlation-id") ?? "" });
  if (token) forward.set("authorization", `Bearer ${token.accessToken}`);
  for (const name of ["content-type", "idempotency-key"]) {
    const value = req.headers.get(name);
    if (value) forward.set(name, value);
  }
  try {
    const res = await fetch(apiUrl(`/${path}${req.nextUrl.search}`), {
      method: req.method, headers: forward, cache: "no-store",
      body: req.method === "GET" ? undefined : (await req.text()) || undefined,
    });
    log.info({ path, method: req.method, status: res.status }, "api call finished");
    return new NextResponse(res.status === 204 ? null : await res.text(), {
      status: res.status, headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  } catch (err) {
    log.error({ path, err }, "api unreachable");
    return fail(502, "The booking service is unreachable. Please try again.");
  }
}
export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
