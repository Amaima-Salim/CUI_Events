import { Router } from "express";
import { createHash } from "node:crypto";
import { z } from "zod";
import { ApiError, notFound } from "../errors";
import { Reservation, STATUSES, User } from "../models";
import { assertOwnerOrStaff, authenticate, authorize } from "../middleware/auth";
import { meta, objectId, paging, parse } from "../middleware/validate";
import { changeStatus, createReservation } from "../services/reservations";
import { safeRedis } from "../redis";
import { reservationDto } from "../dto";

const id = (value: unknown) => parse(z.object({ id: objectId }), { id: value }).id;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Mounted at /reservations and at /bookings (the lab-final name). Never cached. */
export function reservationsRouter(final = false) {
  const router = Router();
  router.use(authenticate);

  router.post("/", authorize("student"), async (req, res) => {
    const body = parse(z.strictObject({ eventId: objectId, seats: z.number().int().min(1).max(10).default(1) }), req.body);
    const header = req.get("idempotency-key");
    if (header && header.length > 100) throw new ApiError(422, "VALIDATION_ERROR", "Idempotency-Key is too long");
    const key = header ? `idem:${req.user!.id}:${header}` : null;
    const fingerprint = createHash("sha1").update(JSON.stringify(body)).digest("hex");

    if (key) {
      const claimed = await safeRedis(async (r) => (await r.set(key, JSON.stringify({ fingerprint }), "EX", 86_400, "NX")) ?? "exists");
      if (claimed === "exists") {
        const saved = JSON.parse((await safeRedis((r) => r.get(key))) ?? "{}");
        if (saved.fingerprint !== fingerprint) throw new ApiError(422, "IDEMPOTENCY_MISMATCH", "This Idempotency-Key was used for a different request");
        if (!saved.response) throw new ApiError(409, "REQUEST_IN_PROGRESS", "The first request is still being processed");
        return void res.set("Idempotent-Replayed", "true").status(201).json(saved.response);
      }
    }
    try {
      const dto = await createReservation(req.user!.id, body.eventId, body.seats);
      if (key) await safeRedis((r) => r.set(key, JSON.stringify({ fingerprint, response: dto }), "EX", 86_400));
      res.status(201).json(dto);
    } catch (err) {
      if (key) await safeRedis((r) => r.del(key)); // a failed request may be retried
      throw err;
    }
  });

  const list = z.object({ ...paging, status: z.enum(STATUSES).optional(), eventId: objectId.optional(), q: z.string().trim().max(60).optional() });
  async function send(req: import("express").Request, res: import("express").Response, ownOnly: boolean) {
    const { page, limit, status, eventId, q } = parse(list, req.query);
    const filter: Record<string, unknown> = { ...(status && { status }), ...(eventId && { event: eventId }) };
    if (ownOnly) filter.user = req.user!.id;
    if (q) {
      const match = { $regex: escape(q), $options: "i" };
      const users = ownOnly ? [] : await User.find({ $or: [{ name: match }, { username: match }] }).distinct("_id");
      filter.$or = [{ code: match }, ...(ownOnly ? [] : [{ user: { $in: users } }])];
    }
    const [items, total] = await Promise.all([
      Reservation.find(filter).sort("-createdAt").skip((page - 1) * limit).limit(limit).populate("event").populate("user"),
      Reservation.countDocuments(filter),
    ]);
    res.set("Cache-Control", "no-store").json({ data: items.map(reservationDto), meta: meta(page, limit, total) });
  }

  router.get("/", async (req, res) => { await send(req, res, req.user!.role === "student"); });
  router.get("/mine", authorize("student"), async (req, res) => { await send(req, res, true); });

  router.get("/:id", async (req, res) => {
    const reservation = await Reservation.findById(id(req.params.id));
    if (!reservation) throw notFound("Reservation");
    assertOwnerOrStaff(req.user!, reservation.user);
    await reservation.populate(["event", "user"]);
    res.set("Cache-Control", "no-store").json(reservationDto(reservation));
  });

  router.patch("/:id/status", final ? authorize("staff") : authorize("staff", "admin"), async (req, res) => {
    const { status } = parse(z.strictObject({ status: z.enum(STATUSES) }), req.body);
    res.json(await changeStatus(req.user!, id(req.params.id), status));
  });

  router.post("/:id/cancel", async (req, res) => {
    res.json(await changeStatus(req.user!, id(req.params.id), "cancelled"));
  });
  return router;
}
