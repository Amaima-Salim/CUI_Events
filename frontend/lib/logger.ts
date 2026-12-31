import pino from "pino";
export const logger = pino({ level: process.env.LOG_LEVEL || "info", base: { service: "campus-booking" }, timestamp: pino.stdTimeFunctions.isoTime });
export const requestLogger = (headers: Headers) =>
  logger.child({ correlationId: headers.get("x-correlation-id") ?? "unknown" });
