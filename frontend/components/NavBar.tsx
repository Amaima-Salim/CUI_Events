"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Ticket } from "lucide-react";
import { useConnection } from "./Realtime";

export default function NavBar() {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const connection = useConnection();
  const role = session?.user?.role;
  const links = [
    ["/resources", "Events"],
    ["/saved", "Saved"],
    ...(role === "student" ? [["/dashboard", "My reservations"]] : []),
    ...(role === "staff" ? [["/staff", "Overview"], ["/staff/events", "Manage events"], ["/staff/reservations", "Reservations"]] : []),
    ...(role === "admin" ? [["/admin", "Users"]] : []),
  ];
  const active = (href: string) => (href === "/staff" ? pathname === href : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-bold text-slate-900">
          <span className="rounded-lg bg-indigo-600 p-1.5 text-white"><Ticket size={18} aria-hidden /></span>CUI Events
        </Link>
        <div className="order-3 flex w-full gap-1 overflow-x-auto md:order-none md:w-auto">
          {links.map(([href, label]) => (
            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium ${active(href) ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-100"}`}>
              {label}
            </Link>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-3 text-sm">
          {session?.user ? (
            <>
              <span className="flex items-center gap-1.5 text-xs text-slate-500" title="Real-time connection">
                <span className={`h-2 w-2 rounded-full ${connection === "live" ? "bg-emerald-500" : "animate-pulse bg-amber-500"}`} />
                {connection === "live" ? "Live" : "Connecting"}
              </span>
              <span className="hidden text-right leading-tight sm:block">
                <span className="block font-semibold">{session.user.name}</span>
                <span className="block text-xs capitalize text-slate-500">{role}</span>
              </span>
              <button className="btn btn-secondary btn-sm" onClick={() => { queryClient.clear(); void signOut({ callbackUrl: "/" }); }}>
                <LogOut size={14} aria-hidden />Log out
              </button>
            </>
          ) : status === "unauthenticated" && (
            <>
              <Link href="/login" className="font-medium text-slate-700">Log in</Link>
              <Link href="/register" className="btn btn-sm">Sign up</Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
