import type { DefaultSession } from "next-auth";
import type { Role } from "@/lib/types";
declare module "next-auth" {
  interface User { role: Role; accessToken: string; accessExpires: number; refreshToken: string }
  interface Session { user?: DefaultSession["user"] & { id: string; role: Role } }
}
declare module "next-auth/jwt" {
  interface JWT { userId: string; role: Role; accessToken: string; accessExpires: number; refreshToken: string }
}
