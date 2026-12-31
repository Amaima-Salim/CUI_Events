import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import request from "supertest";
import { config } from "../src/config";
import { connectRedis, redis } from "../src/redis";
import { createApp } from "../src/app";
import { closeRealtime, initRealtime } from "../src/realtime";
import { Event, RefreshToken, Reservation, User, type Role } from "../src/models";
import { signToken } from "../src/middleware/auth";

export let server: Server;
export let url: string;
export const api = () => request(server);

export async function start() {
  await mongoose.connect(config.MONGO_URL);
  await connectRedis();
  for (const m of [User, Event, Reservation, RefreshToken]) {
    await (m as typeof User).createCollection();
    await (m as typeof User).syncIndexes();
  }
  server = createServer(createApp());
  initRealtime(server);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}
export async function reset() {
  await Promise.all([User, Event, Reservation, RefreshToken].map((m) => (m as typeof User).deleteMany({})));
  await redis?.flushdb();
}
export async function stop() {
  await closeRealtime();
  await mongoose.disconnect();
  redis?.disconnect();
}
export async function makeUser(username: string, role: Role = "student") {
  const user = await User.create({ name: username, username, email: `${username}@t.pk`, role, passwordHash: await bcrypt.hash("pass1234", 4) });
  const token = signToken({ id: String(user._id), role }, "access", 600);
  return { id: String(user._id), token, auth: { Authorization: `Bearer ${token}` } };
}
export async function makeEvent(capacity = 5) {
  const event = await Event.create({
    title: "Test event", description: "A test event description", venue: "Hall", category: "Seminar",
    startsAt: new Date(Date.now() + 86_400_000), endsAt: new Date(Date.now() + 90_000_000), capacity, seatsLeft: capacity,
  });
  return String(event._id);
}
