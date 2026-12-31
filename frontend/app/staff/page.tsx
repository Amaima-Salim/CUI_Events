import Link from "next/link";
import type { Metadata } from "next";
import { Stat } from "@/components/ui";
import { requireRole } from "@/lib/server-auth";
import type { Stats, Status } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Overview" };

export default async function StaffOverview() {
  const { get, user } = await requireRole("staff", "/staff"); // checked again on the server
  const s = await get<Stats>("/stats");
  const statuses: Status[] = ["pending", "confirmed", "completed", "cancelled"];
  const totalReservations = statuses.reduce((sum, k) => sum + (s.reservations[k] ?? 0), 0);
  const bar = (part: number, whole: number, color = "bg-indigo-500") => (
    <div className="mt-1 h-2 rounded-full bg-slate-100"><div className={`h-full rounded-full ${color}`} style={{ width: `${whole ? (part / whole) * 100 : 0}%` }} /></div>
  );
  return (
    <>
      <h1>Overview</h1>
      <p className="mb-5 text-slate-500">Welcome, {user.name}</p>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Events" value={s.events} hint={`${s.upcoming} upcoming`} />
        <Stat label="Seats reserved" value={s.reserved} hint={`of ${s.capacity}`} />
        <Stat label="Fill rate" value={`${s.capacity ? Math.round((s.reserved / s.capacity) * 100) : 0}%`} />
        <Stat label="Awaiting approval" value={s.reservations.pending ?? 0} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3">Most popular events</h2>
          <ul className="space-y-3 text-sm">
            {s.popular.map((e) => (
              <li key={e.id}>
                <div className="flex justify-between gap-3">
                  <Link className="truncate hover:text-indigo-700" href={`/staff/events/${e.id}`}>{e.title}</Link>
                  <span className="text-slate-500">{e.capacity - e.seatsLeft}/{e.capacity}</span>
                </div>
                {bar(e.capacity - e.seatsLeft, e.capacity)}
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2 className="mb-3">Reservations by status</h2>
          <ul className="space-y-3 text-sm capitalize">
            {statuses.map((k) => (
              <li key={k}>
                <div className="flex justify-between"><span>{k}</span><span className="text-slate-500">{s.reservations[k] ?? 0}</span></div>
                {bar(s.reservations[k] ?? 0, totalReservations)}
              </li>
            ))}
          </ul>
          <Link className="btn mt-5" href="/staff/reservations">Review reservations</Link>
        </section>
      </div>
    </>
  );
}
