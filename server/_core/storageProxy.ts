import type { Express } from "express";
import { ENV } from "./env";
import { storageGet } from "../storage";

/**
 * Legacy object URL handler.
 *
 * Older rows (blog hero images, avatars, partner logos) were stored with
 * `/manus-storage/<key>` URLs. Keep that path working after the move off
 * Manus:
 *  - with STORAGE_BACKEND=r2, sign the object from R2 (same key) and redirect;
 *  - otherwise fall back to the legacy Forge-compatible upload proxy.
 */
export function registerStorageProxy(app: Express) {
  app.get("/manus-storage/*", async (req, res) => {
    const key = (req.params as any)[0];
    if (!key) {
      res.status(400).send("Missing storage key");
      return;
    }
    if (process.env.STORAGE_BACKEND === "r2") {
      try {
        const { url } = await storageGet(key);
        res.set("Cache-Control", "no-store");
        res.redirect(307, url);
      } catch (err) {
        console.error("[StorageProxy] R2 signing failed:", err);
        res.status(502).send("Storage backend error");
      }
      return;
    }
    if (!ENV.aiApiUrl || !ENV.aiApiKey) {
      res.status(500).send("Storage proxy not configured");
      return;
    }
    try {
      const forgeUrl = new URL(
        "v1/storage/presign/get",
        ENV.aiApiUrl.replace(/\/+$/, "") + "/"
      );
      forgeUrl.searchParams.set("path", key);
      const forgeResp = await fetch(forgeUrl, {
        headers: { Authorization: `Bearer ${ENV.aiApiKey}` },
      });
      if (!forgeResp.ok) {
        const body = await forgeResp.text().catch(() => "");
        console.error(
          `[StorageProxy] forge error: ${forgeResp.status} ${body}`
        );
        res.status(502).send("Storage backend error");
        return;
      }
      const { url } = (await forgeResp.json()) as { url: string };
      if (!url) {
        res.status(502).send("Empty signed URL from backend");
        return;
      }
      res.set("Cache-Control", "no-store");
      res.redirect(307, url);
    } catch (err) {
      console.error("[StorageProxy] failed:", err);
      res.status(502).send("Storage proxy error");
    }
  });
}
