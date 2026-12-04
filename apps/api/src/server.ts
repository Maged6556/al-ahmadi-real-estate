// OpenTelemetry instrumentation must be loaded first
import "./instrumentation.js";

import Redis from "ioredis";
import { createApp } from "./app.js";
import { prisma } from "./lib/prisma.js";
import { loadEnv } from "./config/load-env.js";
import { parseEnv } from "./config/env.js";
import { accountLifecycleRepository } from "./modules/auth/account-lifecycle.repository.js";
import { AccountLifecycleService } from "./modules/auth/account-lifecycle.service.js";
import { createMailQueue } from "./modules/auth/mail.queue.js";
loadEnv();

// Global error handlers
process.on("unhandledRejection", (reason) => {
  console.error("UNHANDLED REJECTION:", reason);
});
process.on("uncaughtException", (error) => {
  console.error("UNCAUGHT EXCEPTION:", error);
});

const env = parseEnv(process.env);

// Validate Redis URL at startup (without logging password)
function validateRedisUrl(url: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Invalid REDIS_URL: must be a valid URL with scheme (redis:// or rediss://)");
  }
  if (parsed.protocol !== "redis:" && parsed.protocol !== "rediss:") {
    throw new Error("REDIS_URL must use redis:// or rediss:// protocol");
  }
  return parsed;
}

// Create Redis client with error handling and auto-reconnect
function createRedisClient(url: string): Redis {
  const parsed = validateRedisUrl(url);
  const isTls = parsed.protocol === "rediss:";
  
  const client = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 3,
    enableOfflineQueue: true,
    retryStrategy: (times) => {
      if (times > 10) {
        console.error("Redis max retries reached, giving up");
        return null;
      }
      return Math.min(times * 200, 2000);
    },
    tls: isTls ? {} : undefined,
  });

  client.on("error", (err) => {
    // Log once per error type to avoid spam
    console.error("Redis client error:", err.message);
  });

  client.on("connect", () => {
    console.info("Redis connected");
  });

  client.on("reconnecting", () => {
    console.warn("Redis reconnecting...");
  });

  client.on("close", () => {
    console.warn("Redis connection closed");
  });

  return client;
}

const redis = createRedisClient(env.REDIS_URL);
await redis.connect();

const mailQueue = createMailQueue(
  env.REDIS_URL,
  env.RESEND_API_KEY,
  env.EMAIL_FROM ?? "Al-ahmadi <no-reply@example.com>",
);
const accountLifecycle = new AccountLifecycleService(
  accountLifecycleRepository,
  mailQueue,
  { webBaseUrl: env.WEB_BASE_URL },
);
const app = createApp(env, { redisClient: redis, accountLifecycle });
async function purgeExpiredEmailTokens() {
  try {
    await prisma.emailToken.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        event: "expired_email_token_cleanup_failed",
        errorName: error instanceof Error ? error.name : "UnknownError",
      }),
    );
  }
}

void purgeExpiredEmailTokens();
const emailTokenCleanupTimer = setInterval(
  () => void purgeExpiredEmailTokens(),
  24 * 60 * 60 * 1000,
);
emailTokenCleanupTimer.unref();

const server = app.listen(env.API_PORT, "0.0.0.0", () => {
  console.info(`API listening on port ${env.API_PORT}`);
});

function shutdown() {
  clearInterval(emailTokenCleanupTimer);
  server.close((error) => {
    if (error) {
      console.error("API shutdown failed.");
      process.exitCode = 1;
    }

    void Promise.allSettled([mailQueue.close(), prisma.$disconnect()]).then(
      (results) => {
        redis.disconnect();
        if (results.some((result) => result.status === "rejected")) {
          console.error(
            JSON.stringify({
              level: "error",
              event: "api_shutdown_failed",
            }),
          );
          process.exitCode = 1;
        }
      },
    );
  });
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
