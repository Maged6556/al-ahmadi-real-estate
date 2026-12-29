import cors from "cors";
import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import Redis from "ioredis";
import type { Redis as RedisClient } from "ioredis";
import { errorHandler } from "./middleware/error.js";
import { requestId } from "./middleware/request-id.js";
import { createApiRateLimiters } from "./middleware/rate-limit.js";
import { AppError } from "./lib/app-error.js";
import { prisma } from "./lib/prisma.js";
import {
  authRepository,
  type AuthRepository,
} from "./modules/auth/auth.repository.js";
import { createAuthRouter } from "./modules/auth/auth.routes.js";
import { clearSessionCookies } from "./modules/auth/auth.routes.js";
import { createAccountRouter } from "./modules/auth/account.routes.js";
import type { AccountLifecycleService } from "./modules/auth/account-lifecycle.service.js";
import { AuthService } from "./modules/auth/auth.service.js";
import type { ApiEnv } from "./config/env.js";
import {
  listingsRepository,
  type ListingRepository,
} from "./modules/listings/listings.repository.js";
import { createListingsRouter } from "./modules/listings/listings.routes.js";
import {
  mediaRepository,
  type MediaRepository,
} from "./modules/media/media.repository.js";
import { createMediaRouter } from "./modules/media/media.routes.js";
import { CloudinaryStorage } from "./modules/media/cloudinary-storage.js";
import type { StorageProvider } from "./modules/media/storage-provider.js";
import {
  dashboardRepository,
  type DashboardRepository,
} from "./modules/admin/dashboard.repository.js";
import { createDashboardRouter } from "./modules/admin/dashboard.routes.js";
import { createAdsenseRouter } from "./modules/adsense/adsense.routes.js";

function validateCloudinaryConfig(
  env: Pick<
    ApiEnv,
    "CLOUDINARY_CLOUD_NAME" | "CLOUDINARY_API_KEY" | "CLOUDINARY_API_SECRET"
  >,
): {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
} {
  const missing = [];
  if (!env.CLOUDINARY_CLOUD_NAME) missing.push("CLOUDINARY_CLOUD_NAME");
  if (!env.CLOUDINARY_API_KEY) missing.push("CLOUDINARY_API_KEY");
  if (!env.CLOUDINARY_API_SECRET) missing.push("CLOUDINARY_API_SECRET");
  if (missing.length > 0) {
    throw new AppError(
      500,
      "CONFIGURATION_ERROR",
      `Missing required Cloudinary environment variables: ${missing.join(", ")}. Media uploads will not work.`,
    );
  }
  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME!,
    apiKey: env.CLOUDINARY_API_KEY!,
    apiSecret: env.CLOUDINARY_API_SECRET!,
  };
}

export function createApp(
  env: ApiEnv,
  dependencies: {
    authRepository?: AuthRepository;
    listingsRepository?: ListingRepository;
    mediaRepository?: MediaRepository;
    mediaStorage?: StorageProvider;
    dashboardRepository?: DashboardRepository;
    accountLifecycle?: AccountLifecycleService;
    rateLimiters?: ReturnType<typeof createApiRateLimiters>;
    redisClient?: RedisClient;
  } = {},
) {
  const app = express();
  const redis =
    dependencies.redisClient ??
    new Redis(env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    });
  const rateLimiters =
    dependencies.rateLimiters ?? createApiRateLimiters(redis);
  const authService = new AuthService(
    dependencies.authRepository ?? authRepository,
    {
      accessTokenSecret: env.JWT_ACCESS_SECRET,
      accessTokenTtlSeconds: env.ACCESS_TOKEN_TTL_SECONDS,
      refreshTokenTtlDays: env.REFRESH_TOKEN_TTL_DAYS,
    },
  );
  const mediaStorage =
    dependencies.mediaStorage ??
    (() => {
      try {
        const { cloudName, apiKey, apiSecret } = validateCloudinaryConfig(env);
        return new CloudinaryStorage({ cloudName, apiKey, apiSecret });
      } catch {
        return undefined;
      }
    })();

  app.locals.redisClient = redis;
  app.set("trust proxy", env.TRUST_PROXY_HOPS);
  app.disable("x-powered-by");
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          baseUri: ["'none'"],
          frameAncestors: ["'none'"],
          formAction: ["'none'"],
          mediaSrc: ["https:"],
        },
      },
      frameguard: { action: "deny" },
    }),
  );
  app.use((_request, response, next) => {
    response.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=()",
    );
    next();
  });
  app.use(
    cors({
      origin: (origin, callback) => {
        const allowed = (env.CORS_ORIGIN ?? "")
          .split(",")
          .map((o) => o.trim())
          .filter(Boolean);
        const isLocalhost =
          origin &&
          env.NODE_ENV !== "production" &&
          /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/.test(
            origin,
          );
        if (!origin || allowed.includes(origin) || isLocalhost) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "X-Requested-With",
        "X-Upload-Token",
        "X-Upload-Content-Type",
      ],
      methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    }),
  );
  app.use(requestId);
  const corsOrigins = (env.CORS_ORIGIN ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  if (env.WEB_BASE_URL && !corsOrigins.includes(env.WEB_BASE_URL)) {
    corsOrigins.push(env.WEB_BASE_URL);
  }
  const isLocalDevelopmentOrigin = (origin: string) =>
    env.NODE_ENV !== "production" &&
    /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/.test(origin);
  const isAllowedOrigin = (origin: string | undefined) => {
    if (!origin) return false;
    if (corsOrigins.includes(origin)) return true;
    return isLocalDevelopmentOrigin(origin);
  };
  app.use(
    "/api",
    // codeql[js/express-missing-csrf-middleware] - CSRF protection via origin + x-requested-with header check
    (request, response, next) => {
      if (["GET", "HEAD", "OPTIONS"].includes(request.method)) {
        next();
        return;
      }
      response.setHeader("Cache-Control", "no-store");
      const origin = request.get("origin");
      const requestedWith = request.get("x-requested-with");
      if (!isAllowedOrigin(origin) || requestedWith !== "XMLHttpRequest") {
        next(
          new AppError(
            403,
            "CSRF_REJECTED",
            "Request origin could not be verified.",
          ),
        );
        return;
      }
      next();
    },
  );
  app.use(rateLimiters.global);
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.get("/healthz", (_request, response) => {
    response.status(200).json({ status: "ok" });
  });

  app.get("/readyz", async (_request, response) => {
    try {
      await Promise.all([prisma.$queryRaw`SELECT 1`, redis.ping()]);
      response.status(200).json({ status: "ready" });
    } catch {
      console.error(
        JSON.stringify({
          level: "error",
          event: "readiness_check_failed",
        }),
      );
      response.status(503).json({ status: "not_ready" });
    }
  });

  app.use(
    "/api/auth",
    createAuthRouter(
      authService,
      {
        cookieSecure: env.NODE_ENV === "production",
        allowedOrigin: isAllowedOrigin,
      },
      rateLimiters,
      dependencies.accountLifecycle,
    ),
  );

  if (dependencies.accountLifecycle) {
    app.use(
      "/api/account",
      createAccountRouter(
        authService,
        dependencies.accountLifecycle,
        isAllowedOrigin,
        (response) =>
          clearSessionCookies(response, env.NODE_ENV === "production"),
      ),
    );
  }

  app.use(
    "/api",
    createListingsRouter(
      dependencies.listingsRepository ?? listingsRepository,
      authService,
      env,
    ),
  );

  app.use(
    "/api/admin",
    createDashboardRouter(
      dependencies.dashboardRepository ?? dashboardRepository,
      authService,
    ),
  );

  app.use(
    "/api/admin/media",
    createMediaRouter(
      dependencies.mediaRepository ?? mediaRepository,
      authService,
      env,
      mediaStorage,
    ),
  );

  app.use("/api/adsense", createAdsenseRouter(authService, isAllowedOrigin));

  app.use("/api", (_request, _response, next) => {
    next(
      new AppError(404, "NOT_FOUND", "The requested resource was not found."),
    );
  });
  app.use(errorHandler);

  return app;
}
