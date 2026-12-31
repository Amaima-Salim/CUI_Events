import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { ApiError, notFound } from "../errors";
import { Event, Reservation, type Status } from "../models";
import { assertOwnerOrStaff, type AuthUser } from "../middleware/auth";
import { reservationDto } from "../dto";
import { emitReservation, emitSeats } from "../realtime";
import { invalidateEvent } from "./cache";

export const TRANSITIONS: Record<Status, Status[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

async function transaction<T>(run: (session: mongoose.ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => run(session));
  } finally {
    await session.endSession();
  }
}

const populated = (id: unknown) => Reservation.findById(id).populate("event").populate("user");

export async function createReservation(userId: string, eventId: string, seats: number) {
  const { id, event } = await transaction(async (session) => {
    // The condition and the decrement are one atomic operation, so overbooking is impossible.
    const event = await Event.findOneAndUpdate(
      { _id: eventId, seatsLeft: { $gte: seats }, endsAt: { $gt: new Date() } },
      { $inc: { seatsLeft: -seats } },
      { new: true, session },
    );
    if (!event) {
      const current = await Event.findById(eventId).session(session);
      if (!current) throw notFound("Event");
      if (current.endsAt <= new Date()) throw new ApiError(409, "EVENT_ENDED", "This event has already ended");
      throw new ApiError(409, "NO_SEATS_LEFT",
        current.seatsLeft === 0 ? "No seats left" : `No seats left for ${seats}: only ${current.seatsLeft} available`);
    }
    const [reservation] = await Reservation.create([{
      code: `CUI-${randomBytes(4).toString("hex").toUpperCase()}`,
      event: eventId, user: userId, seats, statusHistory: [{ status: "pending", by: userId, at: new Date() }],
    }], { session });
    return { id: reservation._id, event };
  });

  await invalidateEvent(eventId); // after commit
  const dto = reservationDto(await populated(id));
  emitSeats(event);
  emitReservation("reservation:created", dto);
  return dto;
}

export async function changeStatus(user: AuthUser, id: string, status: Status) {
  const event = await transaction(async (session) => {
    const current = await Reservation.findById(id).session(session);
    if (!current) throw notFound("Reservation");
    assertOwnerOrStaff(user, current.user);
    const from = current.status as Status;
    if (!TRANSITIONS[from].includes(status)) {
      throw new ApiError(409, "INVALID_TRANSITION", `Cannot change status from ${from} to ${status}`);
    }
    // Matching on the old status stops two parallel cancels releasing seats twice.
    const updated = await Reservation.updateOne(
      { _id: id, status: from },
      { $set: { status }, $push: { statusHistory: { status, by: user.id, at: new Date() } } },
      { session },
    );
    if (!updated.modifiedCount) throw new ApiError(409, "INVALID_TRANSITION", "The reservation was changed by someone else");
    if (status !== "cancelled") return null;
    return Event.findByIdAndUpdate(current.event, { $inc: { seatsLeft: current.seats } }, { new: true, session });
  });

  if (event) {
    await invalidateEvent(String(event._id));
    emitSeats(event);
  }
  const dto = reservationDto(await populated(id));
  emitReservation("reservation:updated", dto);
  return dto;
}
