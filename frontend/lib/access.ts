import type { Role } from "./types";

const id = "[a-f\\d]{24}";
const all: Role[] = ["student", "staff", "admin"];
const staff: Role[] = ["staff"];
// Allow-list for the proxy. "public" needs no login. The API enforces the same rules again.
const rules: [string, RegExp, Role[] | "public"][] = [
  ["GET", /^bookings\/mine$/, ["student"]],
  ["GET", /^events(\/[a-f\d]{24})?$/i, "public"],
  ["POST", /^events$/, staff],
  ["PATCH", new RegExp(`^events/${id}$`, "i"), staff],
  ["DELETE", new RegExp(`^events/${id}$`, "i"), staff],
  ["GET", new RegExp(`^events/${id}/reservations$`, "i"), staff],
  ["GET", /^reservations$/, ["student", "staff"]],
  ["POST", /^reservations$/, ["student"]],
  ["PATCH", new RegExp(`^reservations/${id}/status$`, "i"), staff],
  ["POST", new RegExp(`^reservations/${id}/cancel$`, "i"), ["student", "staff"]],
  ["GET", /^users$/, ["admin"]],
  ["PATCH", new RegExp(`^users/${id}/role$`, "i"), ["admin"]],
  ["POST", /^auth\/socket-ticket$/, all],
];
export const findRule = (method: string, path: string) => rules.find(([m, p]) => m === method && p.test(path))?.[2];
