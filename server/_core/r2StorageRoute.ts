import type { Express } from "express";
import { storageGet } from "../storage";

export function registerR2StorageRoute(app: Express) {
  app.get("/storage/*", async (req, res) => {
    if (process.env.STORAGE_BACKEND !== "r2") {
      res.status(404).send("Not found");
      return;
    }
    const key = (req.params as any)[0];
    if (!key) {
      res.status(400).send("Missing storage key");
      return;
    }
    try {
      const { url } = await storageGet(key);
      res.set("Cache-Control", "no-store");
      res.redirect(302, url);
    } catch (err) {
      console.error("[R2Storage] signing failed:", err);
      res.status(502).send("Storage error");
    }
  });
}
