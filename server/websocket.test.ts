import { createServer } from "node:http";
import { AddressInfo, connect } from "node:net";
import { describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { initializeWebSocket } from "./websocket";

async function listen(
  server: ReturnType<typeof createServer>
): Promise<number> {
  await new Promise<void>(resolve => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  return (server.address() as AddressInfo).port;
}

function readUpgradeResponse(
  port: number,
  path: string,
  waitMs: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = connect({ port, host: "127.0.0.1" }, () => {
      socket.write(
        `GET ${path} HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`
      );
    });
    let buffer = "";
    const timer = setTimeout(() => {
      socket.destroy();
      resolve(buffer);
    }, waitMs);
    socket.on("data", chunk => {
      buffer += chunk.toString("utf8");
    });
    socket.on("error", err => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

describe("initializeWebSocket", () => {
  it("accepts /api/ws and does not abort other upgrade paths", async () => {
    const previousEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "development";
    const server = createServer();
    initializeWebSocket(server);
    const port = await listen(server);

    try {
      const appSocket = new WebSocket(`ws://127.0.0.1:${port}/api/ws`);
      const connected = await new Promise<string>((resolve, reject) => {
        appSocket.once("message", data => resolve(String(data)));
        appSocket.once("error", reject);
      });
      expect(JSON.parse(connected).type).toBe("connected");
      appSocket.terminate();

      const unmatched = await readUpgradeResponse(port, "/vite-hmr", 300);
      expect(unmatched).not.toContain("400");
      expect(unmatched).not.toContain("Bad Request");
    } finally {
      process.env.NODE_ENV = previousEnv;
      server.closeAllConnections();
      server.close();
    }
  });
});
