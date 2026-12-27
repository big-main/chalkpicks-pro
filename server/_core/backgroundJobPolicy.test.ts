import { describe, expect, it } from "vitest";
import { shouldRunBackgroundJobs } from "./backgroundJobPolicy";

describe("shouldRunBackgroundJobs", () => {
  it("enables jobs by default in production", () => expect(shouldRunBackgroundJobs("production", undefined)).toBe(true));
  it("honors an explicit production opt-out", () => expect(shouldRunBackgroundJobs("production", "false")).toBe(false));
  it("allows an explicit opt-in outside production", () => expect(shouldRunBackgroundJobs("development", "true")).toBe(true));
  it("keeps jobs disabled by default outside production", () => expect(shouldRunBackgroundJobs("development", undefined)).toBe(false));
});
