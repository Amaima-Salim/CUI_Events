import Link from "next/link";
import { notFound } from "next/navigation";
import ReservationTable from "@/components/ReservationTable";
import { getEvent } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { requireRole } from "@/lib/server-auth";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole("staff", `/staff/events/${id}`);
  const event = await getEvent(id, { cache: "no-store" });
  if (!event) notFound();
  return (
    <>
      <Link href="/staff/events" className="text-sm text-slate-500 hover:text-indigo-700">Back to events</Link>
      <h1 className="mt-1">{event.title}</h1>
      <p className="mb-5 text-slate-500">{formatDate(event.startsAt)} | {event.venue} | {event.capacity - event.seatsLeft} of {event.capacity} seats reserved</p>
      <ReservationTable eventId={id} />
    </>
  );
}
