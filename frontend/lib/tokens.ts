import type { JWT } from "next-auth/jwt";
import { apiUrl } from "./api";

export const refreshCookie = (res: Response) =>
  res.headers.getSetCookie().find((c) => c.startsWith("refreshToken="))?.split(";")[0].slice("refreshToken=".length) ?? "";

const inFlight = new Map<string, Promise<JWT | null>>();

/** Rotates the API refresh token. null = the session is over. Parallel callers share one request. */
export function refreshTokens(token: JWT): Promise<JWT | null> {
  let pending = inFlight.get(token.refreshToken);
  if (!pending) {
    pending = (async () => {
      const res = await fetch(apiUrl("/auth/refresh"), {
        method: "POST", cache: "no-store", headers: { cookie: `refreshToken=${token.refreshToken}` },
      });
      if (res.status === 401) return null;
      if (!res.ok) return token; // temporary API problem: keep the session and try again later
      const body = await res.json();
      return {
        ...token, role: body.user.role, accessToken: body.accessToken,
        accessExpires: Date.now() + body.expiresIn * 1000, refreshToken: refreshCookie(res),
      };
    })().catch(() => token);
    inFlight.set(token.refreshToken, pending);
    setTimeout(() => inFlight.delete(token.refreshToken), 10_000);
  }
  return pending;
}
