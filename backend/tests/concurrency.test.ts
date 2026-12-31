import { afterAll, beforeAll, expect, test } from "vitest";
import { api, makeEvent, makeUser, reset, start, stop } from "./helpers";
import { Event, Reservation } from "../src/models";

beforeAll(async () => { await start(); await reset(); });
afterAll(stop);

test("5 seats, 20 parallel requests: exactly 5 succeed, 15 get 409, never negative", async () => {
  const eventId = await makeEvent(5);
  const students = await Promise.all(Array.from({ length: 20 }, (_, i) => makeUser(`s${i}`)));
  const results = await Promise.all(students.map((s) => api().post("/api/v1/reservations").set(s.auth).send({ eventId, seats: 1 })));
  const count = (status: number) => results.filter((r) => r.status === status).length;
  console.log(`201: ${count(201)}, 409: ${count(409)}`);
  expect(count(201)).toBe(5);
  expect(count(409)).toBe(15);
  expect(results.find((r) => r.status === 409)!.body.error.code).toBe("NO_SEATS_LEFT");
  expect((await Event.findById(eventId))!.seatsLeft).toBe(0);
  expect(await Reservation.countDocuments({ event: eventId })).toBe(5);
});
