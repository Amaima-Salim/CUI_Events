"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { getSession, signIn } from "next-auth/react";

const home = { student: "/dashboard", staff: "/staff", admin: "/admin" };
const demo = ["student1", "staff1", "admin1"];

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function enter(username: string, password: string) {
    const result = await signIn("credentials", { redirect: false, username, password });
    if (!result?.ok) throw new Error(result?.error || "Login failed");
    const role = (await getSession())?.user?.role ?? "student";
    // Only follow redirects that stay on this site.
    const target = new URL(new URLSearchParams(location.search).get("callbackUrl") || home[role], location.origin);
    location.assign(target.origin === location.origin ? target.href : home[role]);
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    setError("");
    try {
      if (mode === "register") {
        // Goes through a route handler so the browser never calls the API directly.
        const res = await fetch("/api/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(form) });
        if (!res.ok) throw new Error((await res.json()).error?.message ?? "Registration failed");
      }
      await enter(form.username, form.password);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="card mx-auto mt-6 max-w-sm">
      <h1 className="text-2xl">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
      <p className="mb-5 text-sm text-slate-500">{mode === "login" ? "Log in to reserve seats." : "Student accounts only."}</p>
      <form method="post" onSubmit={submit} className="space-y-4">
        {mode === "register" && (
          <>
            <label className="label">Full name<input className="input" name="name" required minLength={2} autoComplete="name" /></label>
            <label className="label">Email<input className="input" name="email" type="email" required autoComplete="email" /></label>
          </>
        )}
        <label className="label">Username<input className="input" name="username" required autoComplete="username" /></label>
        <label className="label">Password
          <input className="input" name="password" type="password" required minLength={mode === "register" ? 8 : 1}
            autoComplete={mode === "login" ? "current-password" : "new-password"} />
        </label>
        <button className="btn w-full" disabled={busy}>{busy ? "Please wait..." : mode === "login" ? "Log in" : "Sign up"}</button>
        {error && <p role="alert" className="alert">{error}</p>}
      </form>
      <p className="mt-4 text-center text-sm text-slate-500">
        {mode === "login" ? <>No account? <Link className="text-indigo-700" href="/register">Sign up</Link></>
          : <>Already registered? <Link className="text-indigo-700" href="/login">Log in</Link></>}
      </p>
      {mode === "login" && process.env.NEXT_PUBLIC_DEMO !== "off" && (
        <div className="mt-4 border-t border-slate-100 pt-4 text-center">
          <p className="mb-2 text-xs text-slate-500">Demo accounts (seed data)</p>
          <div className="flex justify-center gap-2">
            {demo.map((u) => (
              <button key={u} type="button" className="btn btn-secondary btn-sm" disabled={busy}
                onClick={() => { setBusy(true); enter(u, "pass1234").catch((err) => { setError(err.message); setBusy(false); }); }}>
                {u}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
