import type { RequestHandler } from "express";

/** Keep public links and login cookies on the active .live apex domain. */
export const canonicalDomainRedirect: RequestHandler = (req, res, next) => {
  if (req.hostname === "www.chalkpicks.live") {
    res.redirect(308, `https://chalkpicks.live${req.originalUrl}`);
    return;
  }
  next();
};
