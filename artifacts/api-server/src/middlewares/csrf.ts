import type { RequestHandler } from "express";

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function originHost(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).hostname;
  } catch {
    return null;
  }
}

function trustedHosts(): Set<string> {
  const hosts = new Set<string>();
  const domains = process.env["REPLIT_DOMAINS"];
  if (domains) {
    for (const d of domains.split(",")) {
      const h = d.trim();
      if (h) hosts.add(h);
    }
  }
  const dev = process.env["REPLIT_DEV_DOMAIN"];
  if (dev) hosts.add(dev);
  return hosts;
}

/**
 * Lightweight CSRF defense for cookie-authenticated endpoints.
 * For every unsafe HTTP method (POST/PUT/PATCH/DELETE), require an Origin
 * or Referer header whose hostname matches the request's own hostname
 * (or one of the trusted Replit domains).
 *
 * This blocks classic forged-form CSRF and forged-fetch from third-party
 * origins, since browsers always set Origin on cross-origin POSTs.
 *
 * Safe methods (GET/HEAD/OPTIONS) are not state-changing, so we let them through.
 */
export const csrfGuard: RequestHandler = (req, res, next) => {
  if (!UNSAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const claimed =
    originHost(req.headers.origin as string | undefined) ??
    originHost(req.headers.referer as string | undefined);

  if (!claimed) {
    res.status(403).json({
      error: "Missing Origin/Referer header",
      code: "CSRF_MISSING_ORIGIN",
    });
    return;
  }

  // req.hostname respects "trust proxy" so it reads X-Forwarded-Host correctly.
  const expected = req.hostname;
  if (claimed === expected) {
    next();
    return;
  }

  if (trustedHosts().has(claimed)) {
    next();
    return;
  }

  req.log?.warn(
    { claimed, expected, path: req.path },
    "CSRF: cross-origin request blocked",
  );
  res.status(403).json({
    error: "Cross-origin request blocked",
    code: "CSRF_BAD_ORIGIN",
  });
};
