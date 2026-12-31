import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config";
import { forbidden, unauthorized } from "../errors";
import type { Role } from "../models";

export type AuthUser = { id: string; role: Role };
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express { interface Request { user?: AuthUser } }
}

export function signToken(user: AuthUser, type: "access" | "socket", seconds: number) {
  return jwt.sign({ role: user.role, type }, config.JWT_SECRET, { subject: user.id, expiresIn: seconds });
}

export function verifyToken(token: string, types: string[] = ["access"]): AuthUser {
  try {
    const p = jwt.verify(token, config.JWT_SECRET, { algorithms: ["HS256"] }) as jwt.JwtPayload;
    if (!types.includes(p.type)) throw new Error("wrong token type");
    return { id: p.sub!, role: p.role };
  } catch {
    throw unauthorized("Invalid or expired token");
  }
}

export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) throw unauthorized();
  req.user = verifyToken(header.slice(7));
  next();
};

export const authorize = (...roles: Role[]): RequestHandler => (req, _res, next) => {
  if (!roles.includes(req.user!.role)) throw forbidden();
  next();
};

/** Ownership rule: students may touch only their own records. */
export function assertOwnerOrStaff(user: AuthUser, ownerId: unknown) {
  if (user.role === "student" && String(ownerId) !== user.id) throw forbidden();
}
