import pino from "pino";
import { config } from "./config";
export const logger = pino({
  level: config.LOG_LEVEL,
  base: { service: "cui-events-api" },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: ["req.headers.authorization", "req.headers.cookie", "res.headers['set-cookie']"],
});
