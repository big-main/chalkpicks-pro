import { describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import type { Request, Response, NextFunction } from "express";
import { canonicalDomainRedirect } from "./middleware/canonicalDomain";
import { SITE_URL } from "../shared/seo-routes";

function request(hostname: string, originalUrl = "/picks?league=nfl") {
  const redirect = vi.fn();
  const next = vi.fn();
  canonicalDomainRedirect(
    { hostname, originalUrl } as Request,
    { redirect } as unknown as Response,
    next as NextFunction
  );
  return { redirect, next };
}

describe("ChalkPicks .pro canonical domain", () => {
  const retiredHost = ["chalkpicks", "live"].join(".");

  it("uses the .pro apex as the configured application URL", () => {
    // Static check against the committed template so it holds on any clean
    // checkout/CI runner (APP_URL itself lives in the untracked .env).
    const template = readFileSync(
      new URL("../.env.example", import.meta.url),
      "utf8"
    );
    expect(template).toMatch(/^APP_URL=https:\/\/chalkpicks\.pro\s*$/m);
    expect(SITE_URL).toBe("https://chalkpicks.pro");
  });

  it("does not redirect the active apex domain", () => {
    const { redirect, next } = request("chalkpicks.pro");
    expect(redirect).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledOnce();
  });
  it("preserves path and query for the www alias", () => {
    const { redirect, next } = request(
      "www.chalkpicks.pro",
      "/api/trpc/auth.login?batch=1"
    );
    expect(redirect).toHaveBeenCalledWith(
      308,
      "https://chalkpicks.pro/api/trpc/auth.login?batch=1"
    );
    expect(next).not.toHaveBeenCalled();
  });
  it("leaves Manus preview and hosting subdomains alone", () => {
    const { redirect, next } = request("chalkpicks-xui7hd5r.manus.space");
    expect(redirect).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledOnce();
  });
  it("publishes .pro in canonical SEO and sitemaps", () => {
    expect(SITE_URL).toBe("https://chalkpicks.pro");
    for (const file of [
      "../client/index.html",
      "../client/public/sitemap.xml",
      "../client/public/robots.txt",
    ]) {
      const text = readFileSync(new URL(file, import.meta.url), "utf8");
      expect(text).toContain("https://chalkpicks.pro");
      expect(text).not.toContain(`https://${retiredHost}`);
    }
  });
  it("uses .pro in mobile links and generated screenshot branding", () => {
    const ios = readFileSync(
      new URL("../ios/App/App/Info.plist", import.meta.url),
      "utf8"
    );
    const screenshots = readFileSync(
      new URL("../scripts/generate-screenshots.py", import.meta.url),
      "utf8"
    );
    expect(ios).toContain("applinks:chalkpicks.pro");
    expect(ios).not.toContain(`applinks:${retiredHost}`);
    expect(screenshots).toContain('"chalkpicks.pro"');
    expect(screenshots).not.toContain(`"${retiredHost}"`);
  });
  it("uses the canonical domain for notification links", () => {
    const source = readFileSync(
      new URL("./notificationService.ts", import.meta.url),
      "utf8"
    );
    expect(source).toContain("const APP_URL = SITE_URL");
    expect(source).not.toContain("process.env.APP_URL");
  });
  // Live production probe: opt-in so CI never depends on prod uptime.
  it.skipIf(!process.env.APP_URL || process.env.LIVE_HEALTH_CHECK !== "1")(
    "serves health from the configured APP_URL",
    async () => {
      const response = await fetch(`${process.env.APP_URL}/health`);
      expect(response.ok).toBe(true);
      expect((await response.json()).status).toBe("ok");
    },
    15_000
  );
  it("enables the tested backend deployment path", () => {
    const config = JSON.parse(
      readFileSync(new URL("../vercel.json", import.meta.url), "utf8")
    );
    expect(config.git.deploymentEnabled).toBe(true);
    expect(JSON.stringify(config)).not.toContain(retiredHost);
    expect(existsSync(new URL("../api/index.js", import.meta.url))).toBe(true);
  });
});
