import { createHash, randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import { config } from "../config";
import { safeRedis } from "../redis";

const LIST_KEYS = "events:list-keys";
const VERSION = "events:version";
export const itemKey = (id: string) => `events:item:${id}`;
export const listKey = (query: object) =>
  `events:list:${createHash("sha1").update(JSON.stringify(Object.entries(query).sort())).digest("hex")}`;

const ttl = () => Math.max(1, Math.round(config.CACHE_TTL_SECONDS * (0.9 + Math.random() * 0.2))); // ±10% jitter

/** Cache-aside with a stampede lock: one caller rebuilds, the others wait briefly for it. */
export async function cached<T>(key: string, load: () => Promise<T>): Promise<{ value: T; hit: boolean }> {
  const read = async () => {
    const raw = await safeRedis((r) => r.get(key));
    return raw ? (JSON.parse(raw) as T) : null;
  };
  const existing = await read();
  if (existing) return { value: existing, hit: true };

  const lock = `lock:${key}`;
  const owner = randomUUID();
  const got = await safeRedis(async (r) => (await r.set(lock, owner, "PX", 5000, "NX")) ?? "busy");
  if (got === "busy") {
    for (let i = 0; i < 10; i++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      const value = await read();
      if (value) return { value, hit: true };
    }
  }
  const version = await safeRedis((r) => r.get(VERSION));
  try {
    const value = await load();
    // Do not store data that was invalidated while we were reading it.
    if ((await safeRedis((r) => r.get(VERSION))) === version) {
      await safeRedis(async (r) => {
        await r.set(key, JSON.stringify(value), "EX", ttl());
        if (key.startsWith("events:list:")) await r.sadd(LIST_KEYS, key);
      });
    }
    return { value, hit: false };
  } finally {
    if (got === "OK") await safeRedis((r) => r.del(lock));
  }
}

export async function invalidateEvent(id: string) {
  await safeRedis(async (r) => {
    await r.incr(VERSION);
    const lists = await r.smembers(LIST_KEYS);
    await r.del(itemKey(id), LIST_KEYS, ...lists);
  });
}

/** HTTP caching: ETag + Cache-Control + Vary, answering 304 when the client copy is current. */
export function sendCacheable(req: Request, res: Response, body: unknown, hit: boolean) {
  const json = JSON.stringify(body);
  res.set({
    "Cache-Control": "private, max-age=30, must-revalidate",
    ETag: `"${createHash("sha1").update(json).digest("base64url")}"`,
    "X-Cache": hit ? "HIT" : "MISS",
  });
  res.vary("Authorization");
  if (req.fresh) return void res.status(304).end();
  res.type("application/json").send(json);
}
