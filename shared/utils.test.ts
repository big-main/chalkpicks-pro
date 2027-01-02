import { describe, expect, it } from "vitest";
import { isNil, stringifyPrimitive } from "./utils";

describe("isNil", () => {
  it("treats only null and undefined as missing", () => {
    expect(isNil(null)).toBe(true);
    expect(isNil(undefined)).toBe(true);
    expect(isNil(0)).toBe(false);
    expect(isNil("")).toBe(false);
  });
});

describe("stringifyPrimitive", () => {
  it("stringifies primitives and rejects objects", () => {
    expect(stringifyPrimitive("nfl")).toBe("nfl");
    expect(stringifyPrimitive(12)).toBe("12");
    expect(stringifyPrimitive(false)).toBe("false");
    expect(stringifyPrimitive({ sport: "nfl" })).toBe("");
    expect(stringifyPrimitive(undefined, "unknown")).toBe("unknown");
    expect(stringifyPrimitive(Number.NaN, "unknown")).toBe("unknown");
  });
});
