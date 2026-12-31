import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import Redis from "ioredis";
import { config } from "./config";
import { logger } from "./logger";
import { verifyToken } from "./middleware/auth";
import type { ReservationDto } from "./dto";

let io: Server | null = null;
let clients: Redis[] = [];

export function initRealtime(server: HttpServer) {
  io = new Server(server, { cors: { origin: config.CORS_ORIGINS.split(","), credentials: true } });
  if (config.REDIS_URL) {
    const pub = new Redis(config.REDIS_URL);
    const sub = pub.duplicate();
    clients = [pub, sub];
    clients.forEach((c) => c.on("error", (err) => logger.warn({ err: err.message }, "socket redis error")));
    io.adapter(createAdapter(pub, sub));
  }
  io.use((socket, next) => {
    try {
      socket.data.user = verifyToken(String(socket.handshake.auth?.token ?? ""), ["access", "socket"]);
      next();
    } catch {
      next(new Error("unauthorized"));
    }
  });
  io.on("connection", (socket) => {
    const { id, role } = socket.data.user;
    socket.join(["events", `user:${id}`]);
    if (role !== "student") socket.join("staff");
    // Force periodic re-authentication; the client reconnects with a fresh token.
    const timer = setTimeout(() => socket.disconnect(true), config.ACCESS_TTL_SECONDS * 1000);
    socket.on("disconnect", () => clearTimeout(timer));
  });
  return io;
}

export async function closeRealtime() {
  await new Promise<void>((resolve) => (io ? io.close(() => resolve()) : resolve()));
  clients.forEach((c) => c.disconnect());
  io = null;
}

export const emitAll = (event: string, payload: unknown) => io?.to("events").emit(event, payload);
export const emitSeats = (e: { _id: unknown; seatsLeft: number; capacity: number }) =>
  emitAll("seats:changed", { eventId: String(e._id), seatsLeft: e.seatsLeft, capacity: e.capacity, at: new Date().toISOString() });
/** Only the owner and staff ever receive reservation events. */
export const emitReservation = (event: "reservation:created" | "reservation:updated", dto: ReservationDto) =>
  io?.to([`user:${dto.userId}`, "staff"]).emit(event, dto);
