import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock, MapPin, Users } from "lucide-react";
import Save from "@/components/Bookmark";
import ReservePanel from "@/components/ReservePanel";
import { getEvent, getEvents } from "@/lib/api";
import { formatDate, formatTime } from "@/lib/format";

export const revalidate = 60; // ISR

export async function generateStaticParams() {
  try {
    const { data } = await getEvents({ limit: "50" });
    return data.map((e) => ({ id: e.id }));
  } catch {
    return []; // API offline during build: pages are generated on first visit
  }
}

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await getEvent(id, { next: { revalidate: 60 } });
  if (!event) notFound();
  const facts = [
    [CalendarDays, "Date", formatDate(event.startsAt)],
    [Clock, "Time", `${formatTime(event.startsAt)} to ${formatTime(event.endsAt)}`],
    [MapPin, "Venue", event.venue],
    [Users, "Capacity", `${event.capacity} ${event.capacity === 1 ? "seat" : "seats"}`],
  ] as const;

  return (
    <>
      <Link href="/resources" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-indigo-700"><ArrowLeft size={15} />All events</Link>
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <article className="card overflow-hidden p-0">
          <div className="border-b border-slate-200 p-6">
            <div className="flex items-center justify-between"><span className="kicker">{event.category}</span><Save id={event.id} title={event.title}/></div>
            <h1 className="mt-2">{event.title}</h1>
          </div>
          <div className="space-y-6 p-6">
            <dl className="grid gap-4 sm:grid-cols-2">
              {facts.map(([Icon, label, value]) => (
                <div key={label} className="flex gap-3">
                  <Icon size={18} className="mt-0.5 text-indigo-600" aria-hidden />
                  <div><dt className="text-xs uppercase text-slate-500">{label}</dt><dd className="font-medium">{value}</dd></div>
                </div>
              ))}
            </dl>
            <div><h2>About this event</h2><p className="mt-2 whitespace-pre-line text-slate-600">{event.description}</p></div>
          </div>
        </article>
        <ReservePanel event={event} />
      </div>
    </>
  );
}
