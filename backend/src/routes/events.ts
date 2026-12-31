import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { ApiError, notFound } from "../errors";
import { CATEGORIES, Event, Reservation, STATUSES } from "../models";
import { authenticate, authorize } from "../middleware/auth";
import { meta, objectId, paging, parse } from "../middleware/validate";
import { cached, invalidateEvent, itemKey, listKey, sendCacheable } from "../services/cache";
import { eventDto, reservationDto } from "../dto";
import { emitAll, emitSeats } from "../realtime";

const fields = {
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().min(10).max(2000),
  venue: z.string().trim().min(2).max(100),
  category: z.enum(CATEGORIES),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  capacity: z.number().int().min(1).max(10_000),
};
const full = z.strictObject(fields);
const partial = z.strictObject(fields).partial().refine((b) => Object.keys(b).length > 0, "Nothing to update");
const listQuery = z.object({
  ...paging,
  q: z.string().trim().max(80).default(""),
  category: z.enum(CATEGORIES).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  sort: z.enum(["startsAt", "-startsAt", "title", "-seatsLeft"]).default("startsAt"),
});
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const checkDates = (startsAt: Date, endsAt: Date) => {
  if (endsAt <= startsAt) throw new ApiError(422, "VALIDATION_ERROR", "endsAt must be after startsAt");
};
const id = (value: unknown) => parse(z.object({ id: objectId }), { id: value }).id;

async function update(eventId: string, body: z.infer<typeof partial>) {
  const current = await Event.findById(eventId);
  if (!current) throw notFound("Event");
  checkDates(body.startsAt ?? current.startsAt, body.endsAt ?? current.endsAt);
  const { capacity, ...rest } = body;
  const set: Record<string, unknown> = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, { $literal: v }]));
  const filter: Record<string, unknown> = { _id: eventId };
  if (capacity !== undefined) {
    const reserved = { $subtract: ["$capacity", "$seatsLeft"] };
    filter.$expr = { $lte: [reserved, capacity] };
    set.capacity = capacity;
    set.seatsLeft = { $subtract: [capacity, reserved] };
  }
  // One atomic pipeline update, safe against reservations arriving at the same moment.
  const event = await Event.findOneAndUpdate(filter, [{ $set: { ...set, updatedAt: "$$NOW" } }], { new: true, updatePipeline: true });
  if (!event) throw new ApiError(409, "CAPACITY_BELOW_RESERVED", "Capacity cannot be lower than the seats already reserved");
  await invalidateEvent(eventId);
  emitAll("event:updated", eventDto(event));
  if (capacity !== undefined) emitSeats(event);
  return eventDto(event);
}

/** Mounted at /events and at /resources (the lab-final name for the same catalogue). */
export function eventsRouter() {
  const router = Router();
  const staff = [authenticate, authorize("staff", "admin")];

  router.get("/", async (req, res) => {
    const query = parse(listQuery, req.query);
    const { value, hit } = await cached(listKey(query), async () => {
      const { page, limit, q, category, from, to, sort } = query;
      const filter: Record<string, unknown> = {};
      if (q) filter.$or = ["title", "description", "venue"].map((f) => ({ [f]: { $regex: escape(q), $options: "i" } }));
      if (category) filter.category = category;
      if (from || to) filter.startsAt = { ...(from && { $gte: from }), ...(to && { $lte: to }) };
      const [items, total] = await Promise.all([
        Event.find(filter).sort(`${sort} _id`).skip((page - 1) * limit).limit(limit),
        Event.countDocuments(filter),
      ]);
      return { data: items.map(eventDto), meta: meta(page, limit, total) };
    });
    sendCacheable(req, res, value, hit);
  });

  router.get("/:id", async (req, res) => {
    const eventId = id(req.params.id);
    const { value, hit } = await cached(itemKey(eventId), async () => {
      const event = await Event.findById(eventId);
      if (!event) throw notFound("Event");
      return eventDto(event);
    });
    sendCacheable(req, res, value, hit);
  });

  router.post("/", ...staff, async (req, res) => {
    const body = parse(full, req.body);
    checkDates(body.startsAt, body.endsAt);
    const event = await Event.create({ ...body, seatsLeft: body.capacity, createdBy: req.user!.id });
    await invalidateEvent(String(event._id));
    emitAll("event:created", eventDto(event));
    res.status(201).location(`/api/v1/events/${event._id}`).json(eventDto(event));
  });

  router.put("/:id", ...staff, async (req, res) => { res.json(await update(id(req.params.id), parse(full, req.body))); });
  router.patch("/:id", ...staff, async (req, res) => { res.json(await update(id(req.params.id), parse(partial, req.body))); });

  router.delete("/:id", ...staff, async (req, res) => {
    const eventId = id(req.params.id);
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const event = await Event.findByIdAndDelete(eventId, { session });
        if (!event) throw notFound("Event");
        const active = await Reservation.exists({ event: eventId, status: { $in: ["pending", "confirmed"] } }).session(session);
        if (active) throw new ApiError(409, "HAS_ACTIVE_RESERVATIONS", "Cancel the active reservations before deleting this event");
        await Reservation.deleteMany({ event: eventId }, { session });
      });
    } finally {
      await session.endSession();
    }
    await invalidateEvent(eventId);
    emitAll("event:deleted", { id: eventId });
    res.status(204).end();
  });

  // Nested resource: the reservations of one event.
  router.get("/:id/reservations", ...staff, async (req, res) => {
    const eventId = id(req.params.id);
    const { page, limit, status } = parse(z.object({ ...paging, status: z.enum(STATUSES).optional() }), req.query);
    if (!(await Event.exists({ _id: eventId }))) throw notFound("Event");
    const filter = { event: eventId, ...(status && { status }) };
    const [items, total] = await Promise.all([
      Reservation.find(filter).sort("-createdAt").skip((page - 1) * limit).limit(limit).populate("user").populate("event"),
      Reservation.countDocuments(filter),
    ]);
    res.json({ data: items.map(reservationDto), meta: meta(page, limit, total) });
  });
  return router;
}
