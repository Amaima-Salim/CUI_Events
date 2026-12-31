import { Router } from "express";
import { z } from "zod";
import { ApiError, notFound } from "../errors";
import { Event, RefreshToken, Reservation, ROLES, User } from "../models";
import { authenticate, authorize } from "../middleware/auth";
import { meta, objectId, paging, parse } from "../middleware/validate";
import { eventDto, userDto } from "../dto";

export function usersRouter() {
  const router = Router();
  router.use(authenticate, authorize("admin"));
  router.get("/", async (req, res) => {
    const { page, limit } = parse(z.object(paging), req.query);
    const [items, total] = await Promise.all([
      User.find().sort("name").skip((page - 1) * limit).limit(limit), User.countDocuments(),
    ]);
    res.json({ data: items.map(userDto), meta: meta(page, limit, total) });
  });
  router.patch("/:id/role", async (req, res) => {
    const { id } = parse(z.object({ id: objectId }), req.params);
    const { role } = parse(z.strictObject({ role: z.enum(ROLES) }), req.body);
    if (id === req.user!.id) throw new ApiError(409, "OWN_ROLE", "You cannot change your own role");
    const user = await User.findByIdAndUpdate(id, { role }, { new: true });
    if (!user) throw notFound("User");
    await RefreshToken.updateMany({ user: id, revokedAt: null }, { revokedAt: new Date() }); // new role takes effect
    res.json(userDto(user));
  });
  return router;
}

export function statsRouter() {
  const router = Router();
  router.get("/", authenticate, authorize("staff", "admin"), async (_req, res) => {
    const [seats, byStatus, popular, upcoming] = await Promise.all([
      Event.aggregate([{ $group: { _id: null, events: { $sum: 1 }, capacity: { $sum: "$capacity" }, left: { $sum: "$seatsLeft" } } }]),
      Reservation.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Event.aggregate([
        { $addFields: { filled: { $divide: [{ $subtract: ["$capacity", "$seatsLeft"] }, "$capacity"] } } },
        { $sort: { filled: -1, startsAt: 1 } }, { $limit: 5 },
      ]),
      Event.countDocuments({ startsAt: { $gt: new Date() } }),
    ]);
    const total = seats[0] ?? { events: 0, capacity: 0, left: 0 };
    res.json({
      events: total.events, upcoming, capacity: total.capacity, reserved: total.capacity - total.left,
      reservations: Object.fromEntries(byStatus.map((s) => [s._id, s.count])),
      popular: popular.map(eventDto),
    });
  });
  return router;
}
