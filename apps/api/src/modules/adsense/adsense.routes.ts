import {
  Router,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import {
  getAuthUrl,
  getTokensFromCode,
  getCachedTokens,
  setCachedTokens,
  listAccounts,
  listAdClients,
  listAdUnits,
  generateReport,
  refreshAccessToken,
} from "../../lib/adsense.js";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { AppError } from "../../lib/app-error.js";
import { requireAuth, requirePermission } from "../../middleware/auth.js";
import { requireCsrfHeaders } from "../../middleware/csrf.js";
import type { AuthService } from "../auth/auth.service.js";

type OriginChecker = string | ((origin: string | undefined) => boolean);

const oauthCallbackQuerySchema = z.object({
  code: z.string().min(1).max(4096),
  state: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});

export function createAdsenseRouter(
  authService: AuthService,
  allowedOrigin: OriginChecker,
) {
  const router = Router();
  const pendingOAuthStates = new Map<
    string,
    { value: string; expiresAt: number }
  >();
  const authenticate = requireAuth(authService);
  const authorize = requirePermission("adsense:manage");
  const csrf = requireCsrfHeaders(allowedOrigin);

  router.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  router.use(authenticate, authorize);

  router.get("/auth-url", (req: Request, res: Response) => {
    if (!req.authUser) {
      throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
    }
    const state = randomBytes(32).toString("base64url");
    pendingOAuthStates.set(req.authUser.id, {
      value: state,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });
    const url = getAuthUrl(state);
    res.json({ authUrl: url });
  });

  router.get(
    "/callback",
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(
            401,
            "UNAUTHENTICATED",
            "Authentication is required.",
          );
        }
        const { code, state } = oauthCallbackQuerySchema.parse(req.query);
        const pendingState = pendingOAuthStates.get(req.authUser.id);
        const stateMatches =
          pendingState !== undefined &&
          pendingState.expiresAt > Date.now() &&
          timingSafeEqual(Buffer.from(pendingState.value), Buffer.from(state));

        if (!stateMatches) {
          if (pendingState && pendingState.expiresAt <= Date.now()) {
            pendingOAuthStates.delete(req.authUser.id);
          }
          throw new AppError(
            403,
            "INVALID_OAUTH_STATE",
            "The authorization request could not be verified. Start again.",
          );
        }
        pendingOAuthStates.delete(req.authUser.id);
        const tokens = await getTokensFromCode(code);
        setCachedTokens(tokens);
        res.json({ success: true, message: "AdSense connected successfully" });
      } catch (error) {
        next(error);
      }
    },
  );

  router.get("/status", (_req: Request, res: Response) => {
    const tokens = getCachedTokens();
    res.json({ connected: !!tokens });
  });

  router.post(
    "/refresh",
    csrf,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const currentTokens = getCachedTokens();
        if (!currentTokens?.refresh_token) {
          throw new AppError(401, "NOT_CONNECTED", "AdSense is not connected.");
        }
        const refreshedTokens = await refreshAccessToken(
          currentTokens.refresh_token,
        );
        setCachedTokens({
          ...currentTokens,
          ...refreshedTokens,
          refresh_token:
            refreshedTokens.refresh_token ?? currentTokens.refresh_token,
        });
        res.json({ success: true });
      } catch (error) {
        next(error);
      }
    },
  );

  router.get(
    "/accounts",
    async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const tokens = getCachedTokens();
        if (!tokens) {
          throw new AppError(
            401,
            "NOT_CONNECTED",
            "AdSense not connected. Visit /api/adsense/auth-url first.",
          );
        }
        const accounts = await listAccounts(tokens);
        res.json({ accounts });
      } catch (error) {
        next(error);
      }
    },
  );

  router.get(
    "/accounts/:accountId/adclients",
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const tokens = getCachedTokens();
        if (!tokens) {
          throw new AppError(401, "NOT_CONNECTED", "AdSense not connected");
        }
        const { accountId } = req.params;
        const adclients = await listAdClients(tokens, `accounts/${accountId}`);
        res.json({ adclients });
      } catch (error) {
        next(error);
      }
    },
  );

  router.get(
    "/adclients/:adclientId/adunits",
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const tokens = getCachedTokens();
        if (!tokens) {
          throw new AppError(401, "NOT_CONNECTED", "AdSense not connected");
        }
        const adclientId = req.params.adclientId as string;
        const adunits = await listAdUnits(
          tokens,
          `accounts/${adclientId.split("/")[1]}/adclients/${adclientId.split("/")[3]}`,
        );
        res.json({ adunits });
      } catch (error) {
        next(error);
      }
    },
  );

  router.get(
    "/accounts/:accountId/report",
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const tokens = getCachedTokens();
        if (!tokens) {
          throw new AppError(401, "NOT_CONNECTED", "AdSense not connected");
        }
        const { accountId } = req.params;
        const query = req.query as Record<
          string,
          string | string[] | undefined
        >;
        const report = await generateReport(tokens, `accounts/${accountId}`, {
          dateRange:
            typeof query.dateRange === "string" ? query.dateRange : undefined,
          metrics: Array.isArray(query.metrics)
            ? query.metrics.slice(0, 20)
            : typeof query.metrics === "string"
              ? query.metrics.slice(0, 1600).split(",").slice(0, 20)
              : undefined,
          dimensions: Array.isArray(query.dimensions)
            ? query.dimensions.slice(0, 20)
            : typeof query.dimensions === "string"
              ? query.dimensions.slice(0, 1600).split(",").slice(0, 20)
              : undefined,
        });
        res.json(report);
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}
