import Redis from "ioredis";
import dotenv from "dotenv";

dotenv.config();

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

export const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: 3,
  retryStrategy(times) {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
  lazyConnect: true,
});

redis.on("connect", () => {
  console.log("[redis] Connected to", redisUrl);
});

redis.on("error", (err) => {
  console.error("[redis] Connection error:", err.message);
});

export async function connectRedis() {
  try {
    await redis.connect();
    return true;
  } catch (err) {
    console.error("[redis] Failed to connect:", err);
    return false;
  }
}

export async function disconnectRedis() {
  await redis.quit();
}
