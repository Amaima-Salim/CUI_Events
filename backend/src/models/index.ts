import { Schema, model, type InferSchemaType, type HydratedDocument, Types } from "mongoose";

export const ROLES = ["student", "staff", "admin"] as const;
export type Role = (typeof ROLES)[number];
export const STATUSES = ["pending", "confirmed", "completed", "cancelled"] as const;
export type Status = (typeof STATUSES)[number];
export const CATEGORIES = ["Seminar", "Workshop", "Competition", "Career", "Cultural", "Sports"] as const;

const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  username: { type: String, required: true, unique: true, lowercase: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ROLES, default: "student" },
}, { timestamps: true });

const refreshSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, expires: 0 },
  replacedAt: { type: Date, default: null },
  revokedAt: { type: Date, default: null },
  userAgent: String,
}, { timestamps: true });

const eventSchema = new Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  venue: { type: String, required: true },
  category: { type: String, enum: CATEGORIES, required: true },
  startsAt: { type: Date, required: true },
  endsAt: { type: Date, required: true },
  capacity: { type: Number, required: true, min: 1 },
  seatsLeft: { type: Number, required: true, min: 0 },
  createdBy: { type: Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });
eventSchema.index({ startsAt: 1 });
eventSchema.index({ category: 1, startsAt: 1 });
eventSchema.index({ title: "text", description: "text" });

const reservationSchema = new Schema({
  code: { type: String, required: true, unique: true },
  event: { type: Schema.Types.ObjectId, ref: "Event", required: true },
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  seats: { type: Number, min: 1, max: 10, default: 1 },
  status: { type: String, enum: STATUSES, default: "pending" },
  statusHistory: [{ _id: false, status: String, by: { type: Schema.Types.ObjectId, ref: "User" }, at: Date }],
}, { timestamps: true });
reservationSchema.index({ user: 1, createdAt: -1 });
reservationSchema.index({ event: 1, status: 1 });

export const User = model("User", userSchema);
export const RefreshToken = model("RefreshToken", refreshSchema);
export const Event = model("Event", eventSchema);
export const Reservation = model("Reservation", reservationSchema);

export type UserDoc = HydratedDocument<InferSchemaType<typeof userSchema>>;
export type EventDoc = InferSchemaType<typeof eventSchema> & { _id: Types.ObjectId };
