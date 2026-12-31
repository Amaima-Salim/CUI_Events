import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { Request, Response } from "express";
import { config } from "../config";
import { ApiError, unauthorized } from "../errors";
import { RefreshToken, User, type UserDoc } from "../models";
import { signToken } from "../middleware/auth";
import { userDto } from "../dto";

export const COOKIE = "refreshToken";
const cookieOptions = () => ({
  httpOnly: true, secure: config.NODE_ENV === "production", sameSite: "lax" as const,
  path: "/api/v1/auth", maxAge: config.REFRESH_TTL_DAYS * 86_400_000,
});
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function issueSession(req: Request, res: Response, user: UserDoc) {
  const refresh = randomBytes(32).toString("base64url");
  await RefreshToken.create({
    user: user._id, tokenHash: hash(refresh), userAgent: req.get("user-agent"),
    expiresAt: new Date(Date.now() + config.REFRESH_TTL_DAYS * 86_400_000),
  });
  res.cookie(COOKIE, refresh, cookieOptions());
  return {
    accessToken: signToken({ id: String(user._id), role: user.role }, "access", config.ACCESS_TTL_SECONDS),
    expiresIn: config.ACCESS_TTL_SECONDS,
    user: userDto(user),
  };
}

const DUMMY_HASH = bcrypt.hashSync("timing-equaliser", 10);

export async function login(identifier: string, password: string) {
  const id = identifier.toLowerCase();
  const user = await User.findOne({ $or: [{ username: id }, { email: id }] });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw new ApiError(401, "INVALID_CREDENTIALS", "Invalid username or password");
  return user;
}

/** Rotation: each refresh token works once. Reusing an old one revokes every session of that user. */
export async function rotate(token: string | undefined) {
  if (!token) throw unauthorized("No refresh token");
  const record = await RefreshToken.findOneAndUpdate(
    { tokenHash: hash(token), replacedAt: null, revokedAt: null },
    { replacedAt: new Date() },
  ) ?? await RefreshToken.findOne({ tokenHash: hash(token) });
  if (!record || record.revokedAt || record.expiresAt < new Date()) throw unauthorized("Session expired");
  if (record.replacedAt && Date.now() - record.replacedAt.getTime() >= config.REFRESH_GRACE_MS) {
    await RefreshToken.updateMany({ user: record.user, revokedAt: null }, { revokedAt: new Date() });
    throw new ApiError(401, "TOKEN_REUSE", "Refresh token reuse detected. All sessions were signed out");
  }
  const user = await User.findById(record.user);
  if (!user) throw unauthorized();
  return user;
}

export async function revoke(token: string | undefined, res: Response) {
  if (token) await RefreshToken.updateOne({ tokenHash: hash(token) }, { revokedAt: new Date() });
  res.clearCookie(COOKIE, { ...cookieOptions(), maxAge: undefined });
}
