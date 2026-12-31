"use client";
import { useState, type FormEvent } from "react";
import { seatText } from "@/lib/format";
import type { EventItem } from "@/lib/types";

type Props = {
  events: EventItem[];
  onSubmit: (input: { event: EventItem; seats: number }) => void;
  apiError?: string;
  pending?: boolean;
  initialEvent?: string;
  lockEvent?: boolean;
};

export default function BookingForm({ events, onSubmit, apiError, pending, initialEvent = "", lockEvent }: Props) {
  const [eventId, setEventId] = useState(initialEvent);
  const [seats, setSeats] = useState("1");
  const [error, setError] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    const event = events.find((x) => x.id === eventId);
    const count = Number(seats);
    if (!event) return setError("Please choose an event");
    if (!seats.trim()) return setError("Seats is required");
    if (!Number.isInteger(count) || count < 1 || count > 10) return setError("Seats must be a whole number from 1 to 10");
    setError("");
    onSubmit({ event, seats: count });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {!lockEvent && (
        <label className="label">Event
          <select className="input" value={eventId} onChange={(e) => setEventId(e.target.value)}>
            <option value="">Select an event...</option>
            {events.map((x) => <option key={x.id} value={x.id}>{x.title} ({seatText(x.seatsLeft)})</option>)}
          </select>
        </label>
      )}
      <label className="label">Seats
        <input className="input" type="number" min={1} max={10} value={seats} onChange={(e) => setSeats(e.target.value)} />
      </label>
      <button className="btn w-full" disabled={pending}>{pending ? "Reserving..." : "Reserve seat"}</button>
      {(error || apiError) && <p role="alert" className="alert">{error || apiError}</p>}
    </form>
  );
}
