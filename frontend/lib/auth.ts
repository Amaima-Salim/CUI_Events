import type { NextAuthOptions } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { apiUrl } from "./api";
import { errorMessage } from "./errors";
import { refreshCookie } from "./tokens";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      name: "Credentials",
      credentials: { username: { label: "Username" }, password: { label: "Password", type: "password" } },
      async authorize(credentials) {
        const res = await fetch(apiUrl("/auth/login"), {
          method: "POST", cache: "no-store", headers: { "content-type": "application/json" },
          body: JSON.stringify({ username: credentials?.username, password: credentials?.password }),
        });
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(errorMessage(body, "Login failed"));
        return {
          id: body.user.id, name: body.user.name, email: body.user.email, role: body.user.role,
          accessToken: body.accessToken, accessExpires: Date.now() + body.expiresIn * 1000, refreshToken: refreshCookie(res),
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        const { role, accessToken, accessExpires, refreshToken } = user;
        Object.assign(token, { userId: user.id, role, accessToken, accessExpires, refreshToken });
      }
      return token;
    },
    // API tokens stay in the encrypted httpOnly cookie; the browser only learns who the user is.
    session({ session, token }) {
      if (session.user) Object.assign(session.user, { id: token.userId, role: token.role });
      return session;
    },
  },
  events: {
    async signOut({ token }) {
      await fetch(apiUrl("/auth/logout"), { method: "POST", headers: { cookie: `refreshToken=${token?.refreshToken}` } }).catch(() => {});
    },
  },
};
