export type Role = "student" | "staff" | "admin";
export type Status = "pending" | "confirmed" | "completed" | "cancelled";
export const CATEGORIES = ["Seminar", "Workshop", "Competition", "Career", "Cultural", "Sports"] as const;
export type EventItem = {
  id: string; title: string; description: string; venue: string; category: (typeof CATEGORIES)[number];
  startsAt: string; endsAt: string; capacity: number; seatsLeft: number; availableSeats: number;
};
export type User = { id: string; name: string; username: string; email: string; role: Role };
export type Reservation = {
  id: string; code: string; seats: number; status: Status; eventId: string; userId: string;
  event?: EventItem; user?: User; createdAt: string;
};
export type Page<T> = { data: T[]; meta: { page: number; limit: number; total: number; totalPages: number } };
export type Stats = {
  events: number; upcoming: number; capacity: number; reserved: number;
  reservations: Partial<Record<Status, number>>; popular: EventItem[];
};
