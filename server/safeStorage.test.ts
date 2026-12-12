import { afterEach, describe, expect, it, vi } from "vitest";
import { safeStorageGet, safeStorageSet } from "../client/src/lib/safeStorage";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("safeStorage", () => {
  it("returns a fallback instead of throwing when storage access is blocked", () => {
    vi.stubGlobal("window", {
      get localStorage(): never {
        throw new Error("SecurityError");
      },
    });

    expect(safeStorageGet("key")).toBeNull();
    expect(safeStorageSet("key", "value")).toBe(false);
  });

  it("reads and writes through an available storage area", () => {
    const values = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
      },
    });

    expect(safeStorageSet("key", "value")).toBe(true);
    expect(safeStorageGet("key")).toBe("value");
  });
});
