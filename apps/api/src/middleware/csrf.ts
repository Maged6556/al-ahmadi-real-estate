import type { NextFunction, Request, Response } from "express";
import { AppError } from "../lib/app-error.js";

type OriginChecker = string | ((origin: string | undefined) => boolean);

function isOriginAllowed(
  checker: OriginChecker,
  origin: string | undefined,
): boolean {
  if (typeof checker === "string") {
    return origin === checker;
  }
  return checker(origin);
}

export function requireCsrfHeaders(allowedOrigin: OriginChecker) {
  return (request: Request, response: Response, next: NextFunction) => {
    if (["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      next();
      return;
    }

    response.setHeader("Cache-Control", "no-store");

    const origin = request.get("origin");
    const requestedWith = request.get("x-requested-with");

    if (
      (origin !== undefined && !isOriginAllowed(allowedOrigin, origin)) ||
      requestedWith !== "XMLHttpRequest"
    ) {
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
  };
}
