import { describe, expect, it } from "vitest";
import { checkAdminClaims, type AdminAuthConfig } from "./firebaseAdminAuth";

const config: AdminAuthConfig = {
  projectId: "chalkpicks-pro",
  adminEmail: "owner@example.com",
};

const good = {
  iss: "https://securetoken.google.com/chalkpicks-pro",
  aud: "chalkpicks-pro",
  sub: "uid123",
  email: "Owner@Example.com",
  email_verified: true,
};

describe("checkAdminClaims", () => {
  it("allows the configured admin with verified email", () => {
    expect(checkAdminClaims(good, config)).toEqual({
      ok: true,
      email: "owner@example.com",
    });
  });

  it("fails closed when admin config is missing", () => {
    expect(
      checkAdminClaims(good, { projectId: undefined, adminEmail: "x@y.z" }).ok
    ).toBe(false);
    expect(
      checkAdminClaims(good, { projectId: "chalkpicks-pro", adminEmail: undefined }).ok
    ).toBe(false);
  });

  it("rejects a token issued for another project", () => {
    expect(
      checkAdminClaims({ ...good, iss: "https://securetoken.google.com/other" }, config).ok
    ).toBe(false);
    expect(checkAdminClaims({ ...good, aud: "other" }, config).ok).toBe(false);
  });

  it("rejects unverified email", () => {
    expect(checkAdminClaims({ ...good, email_verified: false }, config).ok).toBe(false);
  });

  it("rejects any other identity", () => {
    expect(checkAdminClaims({ ...good, email: "someone@example.com" }, config).ok).toBe(false);
  });

  it("rejects a missing subject", () => {
    expect(checkAdminClaims({ ...good, sub: "" }, config).ok).toBe(false);
  });
});
