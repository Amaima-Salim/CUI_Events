import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { io, type Socket } from "socket.io-client";
import { api, makeEvent, makeUser, reset, start, stop, url } from "./helpers";
import { Event } from "../src/models";

beforeAll(start);
beforeEach(reset);
afterAll(stop);

const reserve = (user: { auth: { Authorization: string } }, eventId: string, seats = 1) =>
  api().post("/api/v1/reservations").set(user.auth).send({ eventId, seats });
const newEvent = () => ({
  title: "New event", description: "Long enough description", venue: "Hall", category: "Workshop",
  startsAt: new Date(Date.now() + 86_400_000), endsAt: new Date(Date.now() + 90_000_000), capacity: 10,
});

describe("RBAC matrix", () => {
  test("every role against every protected action", async () => {
    const eventId = await makeEvent(50);
    const [student, other, staff, admin] = [await makeUser("stu"), await makeUser("oth"), await makeUser("stf", "staff"), await makeUser("adm", "admin")];
    const mine = (await reserve(student, eventId)).body.id;
    expect((await api().patch(`/api/v1/bookings/${mine}/status`).set(admin.auth).send({ status: "confirmed" })).status).toBe(403);

    for (const [user, allowed] of [[student, false], [staff, true], [admin, true]] as const) {
      const created = await api().post("/api/v1/events").set(user.auth).send(newEvent());
      expect(created.status).toBe(allowed ? 201 : 403);
      const target = created.body.id ?? eventId;
      expect((await api().put(`/api/v1/events/${target}`).set(user.auth).send(newEvent())).status).toBe(allowed ? 200 : 403);
      expect((await api().patch(`/api/v1/events/${target}`).set(user.auth).send({ venue: "Room 2" })).status).toBe(allowed ? 200 : 403);
      expect((await api().delete(`/api/v1/events/${target}`).set(user.auth)).status).toBe(allowed ? 204 : 403);
      expect((await api().get(`/api/v1/events/${eventId}/reservations`).set(user.auth)).status).toBe(allowed ? 200 : 403);
      expect((await api().get(`/api/v1/events/${eventId}`).set(user.auth)).status).toBe(200);
    }
    expect((await reserve(staff, eventId)).status).toBe(403);
    expect((await reserve(admin, eventId)).status).toBe(403);

    expect((await api().get("/api/v1/reservations").set(other.auth)).body.meta.total).toBe(0);
    expect((await api().get("/api/v1/reservations").set(staff.auth)).body.meta.total).toBe(1);
    expect((await api().get(`/api/v1/reservations/${mine}`).set(other.auth)).status).toBe(403);
    expect((await api().get(`/api/v1/reservations/${mine}`).set(student.auth)).status).toBe(200);
    expect((await api().post(`/api/v1/reservations/${mine}/cancel`).set(other.auth)).status).toBe(403);
    expect((await api().patch(`/api/v1/reservations/${mine}/status`).set(student.auth).send({ status: "confirmed" })).status).toBe(403);

    expect((await api().get("/api/v1/users").set(student.auth)).status).toBe(403);
    expect((await api().get("/api/v1/users").set(staff.auth)).status).toBe(403);
    expect((await api().get("/api/v1/users").set(admin.auth)).status).toBe(200);
    expect((await api().patch(`/api/v1/users/${other.id}/role`).set(admin.auth).send({ role: "staff" })).status).toBe(200);
  });
});

describe("reservations", () => {
  test("too many seats returns 409 and leaves seats unchanged", async () => {
    const eventId = await makeEvent(2);
    const res = await reserve(await makeUser("stu"), eventId, 3);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("NO_SEATS_LEFT");
    expect((await Event.findById(eventId))!.seatsLeft).toBe(2);
  });

  test("invalid input is 422, unknown event 404", async () => {
    const student = await makeUser("stu");
    expect((await reserve(student, "abc")).status).toBe(422);
    expect((await reserve(student, "0".repeat(24))).status).toBe(404);
  });

  test("status machine only moves forward", async () => {
    const eventId = await makeEvent(5);
    const student = await makeUser("stu");
    const staff = await makeUser("stf", "staff");
    const id = (await reserve(student, eventId)).body.id;
    const move = (status: string) => api().patch(`/api/v1/bookings/${id}/status`).set(staff.auth).send({ status });
    expect((await move("completed")).status).toBe(409); // skipping
    expect((await move("confirmed")).status).toBe(200);
    expect((await move("completed")).status).toBe(200);
    expect((await move("pending")).body.error.code).toBe("INVALID_TRANSITION");
    expect((await move("cancelled")).status).toBe(409);
  });

  test("cancel releases seats exactly once", async () => {
    const eventId = await makeEvent(5);
    const student = await makeUser("stu");
    const id = (await reserve(student, eventId, 2)).body.id;
    const results = await Promise.all([1, 2, 3].map(() => api().post(`/api/v1/reservations/${id}/cancel`).set(student.auth)));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect((await Event.findById(eventId))!.seatsLeft).toBe(5);
  });

  test("Idempotency-Key prevents a double booking", async () => {
    const eventId = await makeEvent(5);
    const student = await makeUser("stu");
    const send = () => reserve(student, eventId).set("Idempotency-Key", "abc-123");
    const first = await send();
    const retry = await send();
    expect(retry.status).toBe(201);
    expect(retry.body.id).toBe(first.body.id);
    expect((await Event.findById(eventId))!.seatsLeft).toBe(4);
  });

  test("capacity cannot drop below reserved seats; active events cannot be deleted", async () => {
    const eventId = await makeEvent(5);
    const staff = await makeUser("stf", "staff");
    await reserve(await makeUser("stu"), eventId, 3);
    expect((await api().patch(`/api/v1/events/${eventId}`).set(staff.auth).send({ capacity: 2 })).status).toBe(409);
    expect((await api().patch(`/api/v1/events/${eventId}`).set(staff.auth).send({ capacity: 10 })).body.seatsLeft).toBe(7);
    expect((await api().delete(`/api/v1/events/${eventId}`).set(staff.auth)).status).toBe(409);
  });
});

describe("caching", () => {
  test("MISS, HIT, invalidation, ETag 304", async () => {
    const eventId = await makeEvent(5);
    const staff = await makeUser("stf", "staff");
    const get = () => api().get("/api/v1/events");
    expect((await get()).headers["x-cache"]).toBe("MISS");
    const second = await get();
    expect(second.headers["x-cache"]).toBe("HIT");
    expect(second.headers.vary).toContain("Authorization");
    expect((await get().set("If-None-Match", second.headers.etag)).status).toBe(304);
    await api().patch(`/api/v1/events/${eventId}`).set(staff.auth).send({ venue: "Elsewhere" });
    const third = await get().set("If-None-Match", second.headers.etag);
    expect(third.status).toBe(200);
    expect(third.headers["x-cache"]).toBe("MISS");
  });
});

describe("auth", () => {
  const account = { name: "New Student", email: "n@t.pk", username: "newbie", password: "password123" };
  test("register cannot self-assign a role and never returns the hash", async () => {
    expect((await api().post("/api/v1/auth/register").send({ ...account, role: "admin" })).status).toBe(422);
    const res = await api().post("/api/v1/auth/register").send(account);
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("student");
    expect(JSON.stringify(res.body)).not.toContain("passwordHash");
  });
  test("bad tokens are 401", async () => {
    expect((await api().get("/api/v1/auth/me")).status).toBe(401);
    expect((await api().get("/api/v1/auth/me").set("Authorization", "Bearer nope")).status).toBe(401);
  });
  test("refresh rotates, and reuse revokes every session", async () => {
    const first = (await api().post("/api/v1/auth/register").send(account)).headers["set-cookie"];
    const rotated = await api().post("/api/v1/auth/refresh").set("Cookie", first);
    expect(rotated.status).toBe(200);
    const reuse = await api().post("/api/v1/auth/refresh").set("Cookie", first);
    expect(reuse.body.error.code).toBe("TOKEN_REUSE");
    expect((await api().post("/api/v1/auth/refresh").set("Cookie", rotated.headers["set-cookie"])).status).toBe(401);
  });
  test("failed logins are rate limited", async () => {
    const statuses = [];
    for (let i = 0; i < 6; i++) statuses.push((await api().post("/api/v1/auth/login").send({ username: "ghost", password: "x" })).status);
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
  });
});

describe("realtime", () => {
  const connect = (token: string) => new Promise<{ socket: Socket; got: [string, any][] }>((resolve, reject) => {
    const socket = io(url, { auth: { token }, transports: ["websocket"], reconnection: false });
    const got: [string, any][] = [];
    socket.onAny((event, payload) => got.push([event, payload]));
    socket.on("connect", () => resolve({ socket, got }));
    socket.on("connect_error", reject);
  });
  const settle = () => new Promise((r) => setTimeout(r, 300));

  test("rejects an invalid token", async () => {
    await expect(connect("bad")).rejects.toThrow("unauthorized");
  });

  test("seats:changed reaches everyone; reservation events only the owner and staff", async () => {
    const eventId = await makeEvent(5);
    const [a, b, staff] = [await makeUser("aaa"), await makeUser("bbb"), await makeUser("stf", "staff")];
    const [sa, sb, ss] = await Promise.all([a, b, staff].map((u) => connect(u.token)));
    const id = (await reserve(a, eventId, 2)).body.id;
    await api().patch(`/api/v1/reservations/${id}/status`).set(staff.auth).send({ status: "confirmed" });
    await api().post(`/api/v1/reservations/${id}/cancel`).set(a.auth);
    await settle();
    const names = (s: { got: [string, any][] }) => s.got.map(([n]) => n);
    for (const s of [sa, sb, ss]) {
      expect(s.got.filter(([n]) => n === "seats:changed").map(([, p]) => p.seatsLeft)).toEqual([3, 5]);
    }
    expect(names(sa)).toContain("reservation:updated");
    expect(names(ss)).toContain("reservation:created");
    expect(names(sb).filter((n) => n.startsWith("reservation:"))).toEqual([]);
    [sa, sb, ss].forEach((s) => s.socket.close());
  });
});
