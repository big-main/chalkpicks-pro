/**
 * Preview Worker for the Cloudflare Workers Builds check.
 *
 * The live site is the Render service behind https://chalkpicks.live.
 * This Worker forwards requests to that Render origin and does not attach
 * the production hostname. wrangler.jsonc declares no routes.
 */
const RENDER_ORIGIN = "https://chalkpicks-pro.onrender.com";

const HOP_BY_HOP = [
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
];

export default {
  /**
   * @param {Request} request
   * @returns {Promise<Response>}
   */
  async fetch(request) {
    const incoming = new URL(request.url);
    const upstreamUrl = new URL(incoming.pathname + incoming.search, RENDER_ORIGIN);
    const headers = new Headers(request.headers);

    for (const name of HOP_BY_HOP) {
      headers.delete(name);
    }

    headers.set("X-Forwarded-Host", incoming.host);
    headers.set("X-Forwarded-Proto", incoming.protocol.replace(":", ""));

    const init = {
      method: request.method,
      headers,
      redirect: "manual",
    };

    if (request.method !== "GET" && request.method !== "HEAD") {
      init.body = request.body;
      init.duplex = "half";
    }

    return fetch(upstreamUrl, init);
  },
};
