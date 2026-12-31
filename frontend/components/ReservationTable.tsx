"use client";
import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { Empty, Pager, Skeleton, StatusBadge } from "./ui";
import { useToast } from "./Toast";
import { request } from "@/lib/client";
import type { EventItem, Page, Reservation, Status } from "@/lib/types";

// Only legal transitions are offered; the API rejects anything else anyway.
const actions: Record<Status, [Status, string][]> = {
  pending: [["confirmed", "Confirm"], ["cancelled", "Cancel"]],
  confirmed: [["completed", "Complete"], ["cancelled", "Cancel"]],
  completed: [],
  cancelled: [],
};

export function toCsv(rows: Reservation[]) {
  // Leading = + - @ would run as a formula in a spreadsheet, so those cells are prefixed.
  const cell = (v: unknown) => `"${String(v ?? "").replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
  return [["Code", "Name", "Email", "Event", "Seats", "Status", "Reserved at"],
    ...rows.map((r) => [r.code, r.user?.name, r.user?.email, r.event?.title, r.seats, r.status, r.createdAt])]
    .map((row) => row.map(cell).join(",")).join("\r\n");
}

export default function ReservationTable({ eventId }: { eventId?: string }) {
  const [filters, setFilters] = useState({ status: "", event: "", q: "", page: 1 });
  const [code, setCode] = useState("");
  const queryClient = useQueryClient();
  const toast = useToast();
  const set = (change: Partial<typeof filters>) => setFilters((f) => ({ ...f, page: 1, ...change }));

  const query = new URLSearchParams({ page: String(filters.page), limit: "10" });
  if (filters.status) query.set("status", filters.status);
  if (filters.event) query.set("eventId", filters.event);
  if (filters.q) query.set("q", filters.q);
  // With an event id, use the nested resource /events/:id/reservations.
  const path = eventId ? `events/${eventId}/reservations` : "reservations";

  const list = useQuery({
    queryKey: ["reservations", path, query.toString()], placeholderData: keepPreviousData,
    queryFn: () => request<Page<Reservation>>(`${path}?${query}`),
  });
  const events = useQuery({
    queryKey: ["events", "all"], enabled: !eventId,
    queryFn: () => request<Page<EventItem>>("events?limit=100"),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["reservations"] });
  const change = useMutation({
    mutationFn: ({ r, status }: { r: Reservation; status: Status }) => request(`reservations/${r.id}/status`, "PATCH", { status }),
    onError: (e) => toast(e.message, "error"),
    onSettled: refresh,
  });
  const checkIn = useMutation({
    mutationFn: async (value: string) => {
      const found = (await request<Page<Reservation>>(`reservations?q=${encodeURIComponent(value)}`)).data
        .find((r) => r.code === value.toUpperCase());
      if (!found) throw new Error("No ticket with that code");
      if (found.status !== "confirmed") throw new Error(`Ticket is ${found.status}; only confirmed tickets can be checked in`);
      await request(`reservations/${found.id}/status`, "PATCH", { status: "completed" });
      return found;
    },
    onSuccess: (r) => { setCode(""); toast(`Checked in ${r.user?.name}`, "success"); },
    onError: (e) => toast(e.message, "error"),
    onSettled: refresh,
  });

  async function exportCsv() {
    const all = await request<Page<Reservation>>(`${path}?limit=100`);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([toCsv(all.data)], { type: "text/csv" }));
    link.download = "attendees.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {!eventId && (
          <>
            <input className="input mt-0 w-56" aria-label="Search" placeholder="Search name or code" value={filters.q} onChange={(e) => set({ q: e.target.value })} />
            <select className="input mt-0 w-52" aria-label="Filter by event" value={filters.event} onChange={(e) => set({ event: e.target.value })}>
              <option value="">All events</option>
              {events.data?.data.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
            </select>
          </>
        )}
        <select className="input mt-0 w-40" aria-label="Filter by status" value={filters.status} onChange={(e) => set({ status: e.target.value })}>
          <option value="">All statuses</option>
          {Object.keys(actions).map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        {eventId ? <button className="btn btn-secondary ml-auto" onClick={() => exportCsv().catch((e) => toast(e.message, "error"))}><Download size={15} />Export CSV</button> : (
          <form className="ml-auto flex gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) checkIn.mutate(code.trim()); }}>
            <input className="input mt-0 w-44 font-mono uppercase" aria-label="Ticket code" placeholder="CUI-XXXXXXXX" value={code} onChange={(e) => setCode(e.target.value)} />
            <button className="btn" disabled={checkIn.isPending}>Check in</button>
          </form>
        )}
      </div>
      {list.isPending ? <Skeleton /> : list.isError ? <p role="alert" className="alert">{list.error.message}</p>
        : list.data.data.length === 0 ? <Empty>No reservations match.</Empty> : (
        <div className="card overflow-x-auto p-0">
          <table className="table">
            <thead><tr><th>Student</th><th>Event</th><th>Code</th><th>Seats</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {list.data.data.map((r) => (
                <tr key={r.id}>
                  <td><p className="font-medium">{r.user?.name}</p><p className="text-xs text-slate-500">{r.user?.email}</p></td>
                  <td>{r.event?.title}</td>
                  <td className="font-mono text-xs">{r.code}</td>
                  <td data-label="Seats">{r.seats}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td>
                    <div className="flex gap-2">
                      {actions[r.status].map(([status, label]) => (
                        <button key={status} disabled={change.isPending} onClick={() => change.mutate({ r, status })}
                          className={`btn btn-sm ${status === "cancelled" ? "btn-danger" : ""}`}>{label}</button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.data && <Pager page={list.data.meta.page} totalPages={list.data.meta.totalPages} onPage={(page) => set({ page })} />}
    </>
  );
}
