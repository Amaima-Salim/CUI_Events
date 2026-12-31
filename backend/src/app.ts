import express, { type ErrorRequestHandler } from "express";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import helmet from "helmet";
import cors from "cors";
import compression from "compression";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import pinoHttp from "pino-http";
import swaggerUi from "swagger-ui-express";
import YAML from "yaml";
import mongoose from "mongoose";
import { config } from "./config";
import { logger } from "./logger";
import { ApiError } from "./errors";
import { redis, safeRedis } from "./redis";
import { authRouter } from "./routes/auth";
import { eventsRouter } from "./routes/events";
import { reservationsRouter } from "./routes/reservations";
import { statsRouter, usersRouter } from "./routes/admin";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(pinoHttp({
    logger,
    genReqId: (req, res) => {
      const incoming = String(req.headers["x-correlation-id"] || req.headers["x-request-id"] || "");
      const id = /^[\w.-]{1,80}$/.test(incoming) ? incoming : randomUUID();
      res.setHeader("x-correlation-id", id);
      return id;
    },
    customAttributeKeys: { reqId: "correlationId" },
  }));
  app.use(helmet({ contentSecurityPolicy: { directives: { "script-src": ["'self'", "'unsafe-inline'"] } } }));
  app.use(cors({ origin: config.CORS_ORIGINS.split(","), credentials: true, exposedHeaders: ["X-Cache", "ETag"] }));
  app.use(compression());

  const health = async (_req: express.Request, res: express.Response) => {
    const mongo = await mongoose.connection.db?.admin().ping().then(() => "up", () => "down") ?? "down";
    const cache = redis ? ((await safeRedis((r) => r.ping())) ? "up" : "down") : "disabled";
    const healthy = mongo === "up" && cache !== "down";
    res.status(healthy ? 200 : 503).set("Cache-Control", "no-store").json({
      status: healthy ? "ok" : "unhealthy", uptime: process.uptime(), timestamp: new Date().toISOString(),
      dependencies: { mongo, redis: cache },
    });
  };
  app.get(["/health", "/api/v1/health"], health);

  const spec = YAML.parse(readFileSync(path.join(__dirname, "../openapi.yaml"), "utf8"));
  app.get("/openapi.json", (_req, res) => { res.json(spec); });
  app.use("/docs", swaggerUi.serve, swaggerUi.setup(spec));

  app.use(rateLimit({
    windowMs: 60_000, limit: config.GLOBAL_RATE_LIMIT, validate: false,
    message: { error: { code: "RATE_LIMITED", message: "Too many requests" } },
  }));
  app.use(express.json({ limit: "32kb" }), cookieParser());

  app.use("/api/v1/auth", authRouter());
  app.use(["/api/v1/events", "/api/v1/resources"], eventsRouter());
  app.use("/api/v1/reservations", reservationsRouter());
  app.use("/api/v1/bookings", reservationsRouter(true));
  app.use("/api/v1/users", usersRouter());
  app.use("/api/v1/stats", statsRouter());

  app.use((req) => { throw new ApiError(404, "NOT_FOUND", `No route ${req.method} ${req.path}`); });

  // Central error handler: every error leaves in the same envelope.
  const onError: ErrorRequestHandler = (err, req, res, _next) => {
    const known = err instanceof ApiError ? err
      : err.type === "entity.parse.failed" ? new ApiError(400, "BAD_JSON", "Request body is not valid JSON")
      : err.type === "entity.too.large" ? new ApiError(413, "TOO_LARGE", "Request body is too large")
      : new ApiError(500, "INTERNAL", "Something went wrong");
    if (known.status >= 500) req.log.error({ err }, "unhandled error");
    res.status(known.status).json({ error: { code: known.code, message: known.message, details: known.details } });
  };
  app.use(onError);
  return app;
}
