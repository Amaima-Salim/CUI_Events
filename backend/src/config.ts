import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  MONGO_URL: z.string().min(1),
  REDIS_URL: z.string().default(""),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  CORS_ORIGINS: z.string().default("http://localhost:3000"),
  ACCESS_TTL_SECONDS: z.coerce.number().default(15 * 60),
  REFRESH_TTL_DAYS: z.coerce.number().default(7),
  // A just-rotated refresh token is tolerated this long, so parallel requests are not treated as theft.
  REFRESH_GRACE_MS: z.coerce.number().default(30_000),
  LOGIN_RATE_LIMIT: z.coerce.number().default(5),
  GLOBAL_RATE_LIMIT: z.coerce.number().default(600),
  CACHE_TTL_SECONDS: z.coerce.number().default(60),
  LOG_LEVEL: z.string().default("info"),
});

// Fails at boot with a readable message if configuration is wrong.
export const config = schema.parse(process.env);
