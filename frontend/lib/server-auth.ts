import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { getServerSession } from "next-auth";
import { getToken } from "next-auth/jwt";
import { authOptions } from "./auth";
import { apiGet } from "./api";
import type { Role } from "./types";

/** Server-side role check for pages that show protected data. Does not rely on middleware. */
export async function requireRole(role: Role, path: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect(`/login?callbackUrl=${encodeURIComponent(path)}`);
  if (session.user.role !== role) redirect("/forbidden");
  const token = await getToken({ req: { headers: await headers(), cookies: await cookies() } as never });
  return {
    user: session.user,
    get: <T,>(apiPath: string) => apiGet<T>(apiPath, { cache: "no-store", headers: { authorization: `Bearer ${token?.accessToken}` } }),
  };
}
