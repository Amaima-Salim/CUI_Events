"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { Empty, Modal, Pager, Skeleton } from "./ui";
import { useToast } from "./Toast";
import { request } from "@/lib/client";
import { formatDate, formatTime } from "@/lib/format";
import { CATEGORIES, type EventItem, type Page } from "@/lib/types";

// <input type="datetime-local"> works in the browser's local time.
const local = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

function EventForm({ event, onDone }: { event: EventItem | null; onDone: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: (body: unknown) => request(event ? `events/${event.id}` : "events", event ? "PATCH" : "POST", body),
    onSuccess: () => {
      toast(event ? "Event updated" : "Event published", "success");
      void queryClient.invalidateQueries({ queryKey: ["events"] });
      onDone();
    },
  });
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    save.mutate({ ...f, capacity: Number(f.capacity), startsAt: new Date(f.startsAt).toISOString(), endsAt: new Date(f.endsAt).toISOString() });
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="label">Title<input className="input" name="title" required minLength={3} maxLength={100} defaultValue={event?.title} /></label>
      <label className="label">Description<textarea className="input" name="description" required minLength={10} rows={3} defaultValue={event?.description} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Venue<input className="input" name="venue" required minLength={2} defaultValue={event?.venue} /></label>
        <label className="label">Category
          <select className="input" name="category" defaultValue={event?.category ?? CATEGORIES[0]}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        </label>
        <label className="label">Starts<input className="input" type="datetime-local" name="startsAt" required defaultValue={local(event?.startsAt)} /></label>
        <label className="label">Ends<input className="input" type="datetime-local" name="endsAt" required defaultValue={local(event?.endsAt)} /></label>
        <label className="label">Capacity<input className="input" type="number" name="capacity" required min={1} max={10000} defaultValue={event?.capacity ?? 50} /></label>
      </div>
      {save.isError && <p role="alert" className="alert">{save.error.message}</p>}
      <button className="btn w-full" disabled={save.isPending}>{event ? "Save changes" : "Publish event"}</button>
    </form>
  );
}

export default function EventManager() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<EventItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<EventItem | null>(null);
  const toast = useToast();
  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: ["events", "manage", page, q], placeholderData: keepPreviousData,
    queryFn: () => request<Page<EventItem>>(`events?${new URLSearchParams({ page: String(page), limit: "10", q })}`),
  });
  const remove = useMutation({
    mutationFn: (e: EventItem) => request(`events/${e.id}`, "DELETE"),
    onSuccess: () => toast("Event deleted", "success"),
    onError: (e) => toast(e.message, "error"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["events"] }),
  });

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="input mt-0 w-64" aria-label="Search events" placeholder="Search events" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <button className="btn ml-auto" onClick={() => setEditing("new")}><Plus size={16} />New event</button>
      </div>
      {list.isPending ? <Skeleton /> : list.isError ? <p role="alert" className="alert">{list.error.message}</p>
        : list.data.data.length === 0 ? <Empty>No events yet.</Empty> : (
        <div className="card overflow-x-auto p-0">
          <table className="table">
            <thead><tr><th>Event</th><th>When</th><th>Venue</th><th>Reserved</th><th>Actions</th></tr></thead>
            <tbody>
              {list.data.data.map((e) => (
                <tr key={e.id}>
                  <td><p className="font-medium">{e.title}</p><p className="text-xs text-slate-500">{e.category}</p></td>
                  <td>{formatDate(e.startsAt)}<br /><span className="text-xs text-slate-500">{formatTime(e.startsAt)}</span></td>
                  <td>{e.venue}</td>
                  <td data-label="Reserved">{e.capacity - e.seatsLeft} / {e.capacity}</td>
                  <td>
                    <div className="flex gap-2">
                      <Link className="btn btn-secondary btn-sm" href={`/staff/events/${e.id}`}><Users size={14} />Attendees</Link>
                      <button className="btn btn-secondary btn-sm" aria-label={`Edit ${e.title}`} onClick={() => setEditing(e)}><Pencil size={14} /></button>
                      <button className="btn btn-danger btn-sm" aria-label={`Delete ${e.title}`} onClick={() => setDeleting(e)}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.data && <Pager page={page} totalPages={list.data.meta.totalPages} onPage={setPage} />}
      {editing && (
        <Modal title={editing === "new" ? "New event" : "Edit event"} onClose={() => setEditing(null)}>
          <EventForm event={editing === "new" ? null : editing} onDone={() => setEditing(null)} />
        </Modal>
      )}
      {deleting && (
        <Modal title="Delete event?" onClose={() => setDeleting(null)}>
          <p className="text-sm text-slate-600">{deleting.title} will be removed permanently. Events with active reservations cannot be deleted.</p>
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn btn-secondary" onClick={() => setDeleting(null)}>Keep it</button>
            <button className="btn bg-rose-600 hover:bg-rose-700" onClick={() => { remove.mutate(deleting); setDeleting(null); }}>Delete</button>
          </div>
        </Modal>
      )}
    </>
  );
}
