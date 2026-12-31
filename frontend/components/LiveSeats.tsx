"use client";
import { useQuery } from "@tanstack/react-query";
import { request } from "@/lib/client";
import { seatText } from "@/lib/format";

type Seats = { seatsLeft: number; capacity: number };

/** Server value first, then kept current by the seats:changed socket event. */
export function useSeats(eventId: string, initial: Seats, refetch = false) {
  return useQuery({
    queryKey: ["seats", eventId],
    queryFn: async (): Promise<Seats> => {
      const e = await request<Seats>(`events/${eventId}`);
      return { seatsLeft: e.seatsLeft, capacity: e.capacity };
    },
    initialData: initial,
    staleTime: refetch ? 0 : 30_000,
  }).data;
}

export default function LiveSeats({ eventId, seatsLeft, capacity, refetch }: { eventId: string; refetch?: boolean } & Seats) {
  const seats = useSeats(eventId, { seatsLeft, capacity }, refetch);
  const filled = Math.round(((seats.capacity - seats.seatsLeft) / seats.capacity) * 100);
  const low = seats.seatsLeft <= Math.max(2, seats.capacity * 0.15);
  const tone = seats.seatsLeft === 0 ? ["text-rose-600", "bg-rose-500"] : low ? ["text-amber-600", "bg-amber-500"] : ["text-emerald-700", "bg-emerald-500"];
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span key={seats.seatsLeft} className={`font-semibold ${tone[0]}`}>{seatText(seats.seatsLeft)}</span>
        <span className="text-slate-500">{filled}% full</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full transition-all duration-700 ${tone[1]}`} style={{ width: `${filled}%` }} />
      </div>
    </div>
  );
}
