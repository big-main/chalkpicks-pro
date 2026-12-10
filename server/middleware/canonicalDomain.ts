import type { RequestHandler } from "express";

/**
 * Keep public links and login cookies on the active .live apex domain.
 * The retired .pro hosts permanently redirect to the current canonical host.
 */
const CANONICAL_HOST = "chalkpicks.live";
const REDIRECT_HOSTS = new Set([
  "www.chalkpicks.live",
  "chalkpicks.pro",
  "www.chalkpicks.pro",
]);

export const canonicalDomainRedirect: RequestHandler = (req, res, next) => {
  if (REDIRECT_HOSTS.has(req.hostname.toLowerCase())) {
    res.redirect(308, `https://${CANONICAL_HOST}${req.originalUrl}`);
    return;
  }
  next();
};
