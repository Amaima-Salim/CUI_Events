import { NextRequest, NextResponse } from "next/server";
import { encode, getToken, type JWT } from "next-auth/jwt";
import { logger } from "./lib/logger";
import { refreshTokens } from "./lib/tokens";
import type { Role } from "./lib/types";

const areas: [string, Role[] | null][] = [["/dashboard", null], ["/staff", ["staff"]], ["/admin", ["admin"]]];

export async function middleware(req: NextRequest) {
  const incoming = req.headers.get("x-correlation-id") || "";
  const correlationId = /^[\w.-]{1,80}$/.test(incoming) ? incoming : crypto.randomUUID();
  const origin = process.env.NEXTAUTH_URL || req.url;
  const { pathname, search } = req.nextUrl;
  const log = logger.child({ correlationId });
  log.info({ method: req.method, path: pathname }, "request received");

  const secure = (process.env.NEXTAUTH_URL ?? "").startsWith("https://") || !!process.env.VERCEL;
  const cookieName = `${secure ? "__Secure-" : ""}next-auth.session-token`;
  let token: JWT | null = await getToken({ req });
  let newCookie: string | null = null;
  let expired = false;

  // Silent refresh: rotate shortly before the 15 minute access token runs out.
  if (token && token.accessExpires < Date.now() + 60_000) {
    const next = await refreshTokens(token);
    if (!next) {
      token = null;
      expired = true;
      req.cookies.delete(cookieName);
      log.info("session expired");
    } else if (next !== token) {
      token = next;
      newCookie = await encode({ token: next, secret: process.env.NEXTAUTH_SECRET!, maxAge: 7 * 24 * 60 * 60 });
      req.cookies.set(cookieName, newCookie);
      log.info("access token refreshed");
    }
  }

  const headers = new Headers(req.headers);
  headers.set("x-correlation-id", correlationId);
  const done = (res: NextResponse, outcome: string) => {
    res.headers.set("x-correlation-id", correlationId);
    if (newCookie) res.cookies.set(cookieName, newCookie, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 7 * 24 * 60 * 60 });
    if (expired) res.cookies.delete(cookieName);
    log.info({ path: pathname, outcome }, "middleware finished");
    return res;
  };

  const area = areas.find(([p]) => pathname === p || pathname.startsWith(`${p}/`));
  if (area) {
    if (!token) {
      const url = new URL("/login", origin);
      url.searchParams.set("callbackUrl", pathname + search);
      return done(NextResponse.redirect(url), "redirect-login");
    }
    if (area[1] && !area[1].includes(token.role)) {
      return done(NextResponse.redirect(new URL("/forbidden", origin)), "forbidden");
    }
  }
  return done(NextResponse.next({ request: { headers } }), "next");
}

export const config = { runtime: "nodejs", matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"] };
