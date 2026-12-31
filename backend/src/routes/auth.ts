import { Router } from "express";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { config } from "../config";
import { ApiError, notFound } from "../errors";
import { User } from "../models";
import { authenticate, signToken } from "../middleware/auth";
import { parse } from "../middleware/validate";
import { COOKIE, issueSession, login, revoke, rotate } from "../services/auth";
import { userDto } from "../dto";

export function authRouter() {
  const router = Router();
  // Counts only failed attempts, per IP and account.
  const loginLimit = rateLimit({
    windowMs: 60_000, limit: config.LOGIN_RATE_LIMIT, skipSuccessfulRequests: true,
    keyGenerator: (req) => `${req.ip}:${String(req.body?.username ?? req.body?.email ?? "").toLowerCase()}`,
    validate: false,
    message: { error: { code: "RATE_LIMITED", message: "Too many failed logins. Try again in a minute" } },
  });

  router.post("/register", async (req, res) => {
    // strictObject: a client-supplied "role" is rejected.
    const body = parse(z.strictObject({
      name: z.string().trim().min(2).max(60),
      email: z.email(),
      username: z.string().regex(/^[a-zA-Z0-9_.-]{3,30}$/, "3-30 letters, numbers, . _ -"),
      password: z.string().min(8).max(72),
    }), req.body);
    const taken = await User.exists({ $or: [{ email: body.email.toLowerCase() }, { username: body.username.toLowerCase() }] });
    if (taken) throw new ApiError(409, "ALREADY_EXISTS", "That email or username is already registered");
    const user = await User.create({ ...body, password: undefined, passwordHash: await bcrypt.hash(body.password, 10), role: "student" });
    res.status(201).json(await issueSession(req, res, user));
  });

  router.post("/login", loginLimit, async (req, res) => {
    const body = parse(z.object({ username: z.string().optional(), email: z.string().optional(), password: z.string().min(1) })
      .refine((b) => b.username || b.email, { message: "username or email is required" }), req.body);
    const user = await login((body.username ?? body.email)!, body.password);
    res.json(await issueSession(req, res, user));
  });

  router.post("/refresh", async (req, res) => {
    const user = await rotate(req.cookies?.[COOKIE]);
    res.json(await issueSession(req, res, user));
  });

  router.post("/logout", async (req, res) => {
    await revoke(req.cookies?.[COOKIE], res);
    res.status(204).end();
  });

  router.get("/me", authenticate, async (req, res) => {
    const user = await User.findById(req.user!.id);
    if (!user) throw notFound("User");
    res.json(userDto(user));
  });

  // Short-lived token for the browser's WebSocket, so the access token never reaches client code.
  router.post("/socket-ticket", authenticate, (req, res) => {
    res.json({ token: signToken(req.user!, "socket", 60) });
  });
  return router;
}
