import { createServer } from "node:http";
import mongoose from "mongoose";
import { config } from "./config";
import { logger } from "./logger";
import { connectRedis, redis } from "./redis";
import { createApp } from "./app";
import { closeRealtime, initRealtime } from "./realtime";

async function main() {
  await mongoose.connect(config.MONGO_URL);
  await connectRedis();
  const server = createServer(createApp());
  initRealtime(server);
  server.listen(config.PORT, () => logger.info({ port: config.PORT }, "API listening"));

  const shutdown = async (signal: string) => {
    logger.info({ signal }, "shutting down");
    setTimeout(() => process.exit(1), 10_000).unref();
    await closeRealtime(); // also closes the HTTP server
    await mongoose.disconnect();
    redis?.disconnect();
    process.exit(0);
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

process.on("unhandledRejection", (err) => logger.error({ err }, "unhandled rejection"));
main().catch((err) => {
  logger.fatal({ err }, "failed to start");
  process.exit(1);
});
