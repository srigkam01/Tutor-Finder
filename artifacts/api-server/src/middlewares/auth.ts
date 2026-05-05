import type { Request, Response, NextFunction, RequestHandler } from "express";
import { loadSessionUser, type SessionUser } from "../lib/session";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: SessionUser;
    }
  }
}

/**
 * Always loads the user (if signed in) and attaches to req.user.
 * Never blocks the request.
 */
export const attachUser: RequestHandler = async (req, _res, next) => {
  try {
    const u = await loadSessionUser(req);
    if (u) req.user = u;
    next();
  } catch (err) {
    req.log?.warn({ err }, "Failed to load session user");
    next();
  }
};

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: "Sign in required", code: "UNAUTHENTICATED" });
    return;
  }
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: "Sign in required", code: "UNAUTHENTICATED" });
    return;
  }
  if (req.user.role !== "admin") {
    res.status(403).json({ error: "Admin access required", code: "FORBIDDEN" });
    return;
  }
  next();
}
