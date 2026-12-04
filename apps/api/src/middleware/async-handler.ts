import type { Request, Response, NextFunction, RequestHandler } from "express";

export function asyncHandler(
  handler: (request: Request, response: Response, next: NextFunction) => Promise<void>,
): RequestHandler {
  return (request: Request, response: Response, next: NextFunction) => {
    Promise.resolve(handler(request, response, next)).catch(next);
  };
}

export function asyncRoute<
  T extends (request: Request, response: Response, next: NextFunction) => Promise<void>,
>(
  handler: T,
): RequestHandler {
  return asyncHandler(handler);
}