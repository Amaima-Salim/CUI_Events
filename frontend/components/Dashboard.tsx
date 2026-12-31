"use client";
import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { QrCode } from "lucide-react";
import BookingForm from "./BookingForm";
import Ticket from "./Ticket";
import { Empty, Modal, Skeleton, Stat, StatusBadge } from "./ui";
import { useToast } from "./Toast";
import { request } from "@/lib/client";
import { formatDate, formatTime } from "@/lib/format";
import { mineKey, useCreateReservation } from "@/lib/hooks";
import type { EventItem, Page, Reservation } from "@/lib/types";

export default function Dashboard() {
  const { data: session, status } = useSession();
  const preselected = useSearchParams().get("resource") ?? "";
  const queryClient = useQueryClient();
  const toast = useToast();
  const isStudent = session?.user?.role === "student";
  const [tab, setTab] = useState<"active" | "history">("active");
  const [ticket, setTicket] = useState<Reservation | null>(null);
  const [cancelling, setCancelling] = useState<Reservation | null>(null);

  const mine = useQuery({
    queryKey: mineKey(session?.user?.id), enabled: isStudent,
    queryFn: () => request<Page<Reservation>>("bookings/mine?limit=100"),
  });
  const events = useQuery({
    queryKey: ["events", "upcoming"], enabled: isStudent,
    queryFn: () => request<Page<EventItem>>(`events?limit=100&from=${new Date().toISOString().slice(0, 10)}`),
  });
  const create = useCreateReservation();
  const cancel = useMutation({
    mutationFn: (r: Reservation) => request(`reservations/${r.id}/cancel`, "POST"),
    onSuccess: () => toast("Reservation cancelled. The seat was released.", "success"),
    onError: (e) => toast(e.message, "error"),
    onSettled: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ["reservations"] }),
      queryClient.invalidateQueries({ queryKey: ["events"] }),
      queryClient.invalidateQueries({ queryKey: ["seats"] }),
    ]),
  });

  if (status === "loading") return <Skeleton />;
  if (!isStudent) return <Empty>Reservations are for student accounts.</Empty>;

  const all = mine.data?.data ?? [];
  const isActive = (r: Reservation) => r.status === "pending" || r.status === "confirmed";
  const shown = all.filter((r) => (tab === "active") === isActive(r));

  return (
    <>
      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Active" value={all.filter(isActive).length} />
        <Stat label="Pending approval" value={all.filter((r) => r.status === "pending").length} />
        <Stat label="Confirmed" value={all.filter((r) => r.status === "confirmed").length} />
        <Stat label="Attended" value={all.filter((r) => r.status === "completed").length} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section>
          <div className="mb-3 flex gap-2" role="tablist">
            {(["active", "history"] as const).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                className={`btn btn-sm capitalize ${tab === t ? "" : "btn-secondary"}`}>{t}</button>
            ))}
          </div>
          {mine.isPending ? <Skeleton /> : mine.isError ? (
            <p role="alert" className="alert">{mine.error.message} <button className="underline" onClick={() => mine.refetch()}>Retry</button></p>
          ) : shown.length === 0 ? (
            <Empty>Nothing here yet. <Link href="/resources" className="text-indigo-700 underline">Browse events</Link></Empty>
          ) : (
            <ul className="space-y-3" data-testid="reservation-list">
              {shown.map((r) => (
                <li key={r.id} className={`card flex flex-wrap items-center gap-3 ${r.id.startsWith("temp-") ? "opacity-60" : ""}`}>
                  <div className="min-w-0 flex-1 basis-52">
                    <Link href={`/resources/${r.eventId}`} className="font-semibold hover:text-indigo-700">{r.event?.title}</Link>
                    <p className="text-sm text-slate-500">{r.event && `${formatDate(r.event.startsAt)}, ${formatTime(r.event.startsAt)} | ${r.event.venue}`}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <StatusBadge status={r.status} /><span className="font-mono">{r.code}</span><span>{r.seats} seat{r.seats > 1 ? "s" : ""}</span>
                    </p>
                  </div>
                  {isActive(r) && !r.id.startsWith("temp-") && (
                    <div className="flex gap-2">
                      <button className="btn btn-secondary btn-sm" onClick={() => setTicket(r)}><QrCode size={14} />Ticket</button>
                      <button className="btn btn-danger btn-sm" onClick={() => setCancelling(r)}>Cancel</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
        <aside className="card h-fit">
          <h2 className="mb-3">New reservation</h2>
          {events.isPending ? <Skeleton rows={2} /> : events.isError ? <p role="alert" className="alert">{events.error.message}</p> : (
            <BookingForm events={events.data.data} initialEvent={preselected} onSubmit={(input) => { setTab("active"); create.mutate(input); }}
              pending={create.isPending || !mine.data} apiError={create.error?.message} />
          )}
        </aside>
      </div>
      {ticket && <Ticket reservation={ticket} onClose={() => setTicket(null)} />}
      {cancelling && (
        <Modal title="Cancel reservation?" onClose={() => setCancelling(null)}>
          <p className="text-sm text-slate-600">Your {cancelling.seats} seat(s) for <b>{cancelling.event?.title}</b> will be released to others.</p>
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn btn-secondary" onClick={() => setCancelling(null)}>Keep it</button>
            <button className="btn bg-rose-600 hover:bg-rose-700" onClick={() => { cancel.mutate(cancelling); setCancelling(null); }}>Yes, cancel</button>
          </div>
        </Modal>
      )}
    </>
  );
}
