import Redis from "ioredis";
import { config } from "./config";
import { logger } from "./logger";

// Commands fail fast when Redis is down so the API can "fail open".
export const redis = config.REDIS_URL
  ? new Redis(config.REDIS_URL, { maxRetriesPerRequest: 1, enableOfflineQueue: false, lazyConnect: true })
  : null;
redis?.on("error", (err) => logger.warn({ err: err.message }, "redis error"));

export async function connectRedis() {
  await redis?.connect().catch((err) => logger.warn({ err: err.message }, "redis unavailable, continuing without cache"));
}

export async function safeRedis<T>(run: (r: Redis) => Promise<T>): Promise<T | null> {
  if (!redis || redis.status !== "ready") return null;
  try {
    return await run(redis);
  } catch (err) {
    logger.warn({ err: (err as Error).message }, "redis command failed");
    return null;
  }
}
