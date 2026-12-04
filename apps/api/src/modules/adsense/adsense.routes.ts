import {
  Router,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import { requireAuth } from "../../middleware/auth.js";
import type { AuthService } from "../auth/auth.service.js";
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
import { AppError } from "../../lib/app-error.js";

function toStringArray(
  param: string | string[] | undefined,
): string[] | undefined {
  if (!param) return undefined;
  if (Array.isArray(param)) return param;
  return param.split(",");
}

function toString(param: string | string[] | undefined): string | undefined {
  if (!param) return undefined;
  if (Array.isArray(param)) return param[0];
  return param;
}

export function createAdsenseRouter(authService: AuthService) {
  const router = Router();
  const authenticate = requireAuth(authService);

  router.use(authenticate);
  router.use((_request, response, next) => {
    response.setHeader("Cache-Control", "no-store");
    next();
  });

  router.get("/auth-url", (_req: Request, res: Response) => {
    const url = getAuthUrl();
    res.json({ authUrl: url });
  });

  router.get(
    "/callback",
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { code, state } = req.query;
        if (!code || typeof code !== "string") {
          throw new AppError(
            400,
            "INVALID_CODE",
            "Authorization code is required",
          );
        }
        if (!state || typeof state !== "string") {
          throw new AppError(
            400,
            "INVALID_STATE",
            "State parameter is required",
          );
        }
        const tokens = await getTokensFromCode(code, state);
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
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { refreshToken } = req.body;
        if (!refreshToken) {
          throw new AppError(
            400,
            "MISSING_REFRESH_TOKEN",
            "Refresh token is required",
          );
        }
        const tokens = await refreshAccessToken(refreshToken);
        setCachedTokens(tokens);
        res.json({ success: true, tokens });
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
          dateRange: toString(query.dateRange),
          metrics: toStringArray(query.metrics),
          dimensions: toStringArray(query.dimensions),
        });
        res.json(report);
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}
