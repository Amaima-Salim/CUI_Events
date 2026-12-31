"use client";
import Link from "next/link";
import { useSession } from "next-auth/react";
import BookingForm from "./BookingForm";
import LiveSeats, { useSeats } from "./LiveSeats";
import { useCreateReservation } from "@/lib/hooks";
import type { EventItem } from "@/lib/types";

export default function ReservePanel({ event }: { event: EventItem }) {
  const { data: session, status } = useSession();
  const seats = useSeats(event.id, { seatsLeft: event.seatsLeft, capacity: event.capacity }, true);
  const create = useCreateReservation();
  const ended = new Date(event.endsAt) < new Date();
  return (
    <aside className="card space-y-4">
      <h2>Reserve your seat</h2>
      <LiveSeats eventId={event.id} {...seats} />
      {ended ? <p className="alert">This event has ended.</p>
        : status === "loading" ? <p className="text-sm text-slate-500">Loading...</p>
        : !session ? <Link className="btn w-full" href={`/login?callbackUrl=/resources/${event.id}`}>Log in to reserve</Link>
        : session.user?.role !== "student" ? <p className="text-sm text-slate-500">Only students can reserve seats.</p>
        : (
          <>
            {seats.seatsLeft === 0 && <p className="alert">Sold out. A seat may open up if someone cancels.</p>}
            <BookingForm events={[{ ...event, ...seats }]} initialEvent={event.id} lockEvent
              onSubmit={create.mutate} pending={create.isPending} apiError={create.error?.message} />
            {create.isSuccess && <Link className="btn btn-secondary w-full" href="/dashboard">View my ticket</Link>}
          </>
        )}
    </aside>
  );
}
