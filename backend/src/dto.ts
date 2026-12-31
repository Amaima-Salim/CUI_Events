/* eslint-disable @typescript-eslint/no-explicit-any */
// Explicit allow-lists: passwordHash and internals can never leak.
export const userDto = (u: any) => ({ id: String(u._id), name: u.name, username: u.username, email: u.email, role: u.role });

export const eventDto = (e: any) => ({
  id: String(e._id), title: e.title, description: e.description, venue: e.venue, category: e.category,
  startsAt: e.startsAt.toISOString(), endsAt: e.endsAt.toISOString(),
  capacity: e.capacity, seatsLeft: e.seatsLeft, availableSeats: e.seatsLeft,
});

export const reservationDto = (r: any) => {
  const event = r.event?.title ? r.event : null;
  const user = r.user?.username ? r.user : null;
  return {
    id: String(r._id), code: r.code, seats: r.seats, status: r.status,
    eventId: String(event?._id ?? r.event), userId: String(user?._id ?? r.user),
    event: event ? eventDto(event) : undefined,
    user: user ? userDto(user) : undefined,
    statusHistory: (r.statusHistory ?? []).map((h: any) => ({ status: h.status, at: h.at })),
    createdAt: r.createdAt.toISOString(),
  };
};
export type ReservationDto = ReturnType<typeof reservationDto>;
