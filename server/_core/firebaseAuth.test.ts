import bcrypt from "bcryptjs";
import { describe, expect, it, vi } from "vitest";
import {
  checkFirebaseClaims,
  firebaseOpenId,
  PasswordLinkError,
  resolveFirebaseUser,
  type FirebaseUserStore,
} from "./firebaseAuth";

const PROJECT = "chalkpicks-pro";

const good = {
  iss: `https://securetoken.google.com/${PROJECT}`,
  aud: PROJECT,
  sub: "uid123",
  email: "Customer@Example.com",
  email_verified: true,
  name: "Jane",
};

describe("checkFirebaseClaims", () => {
  it("accepts a verified customer and normalises the email", () => {
    expect(checkFirebaseClaims(good, PROJECT)).toEqual({
      ok: true,
      identity: { uid: "uid123", email: "customer@example.com", name: "Jane" },
    });
  });

  it("allows a missing display name", () => {
    const r = checkFirebaseClaims({ ...good, name: undefined }, PROJECT);
    expect(r.ok && r.identity.name).toBe(null);
  });

  it("rejects a token from another project", () => {
    expect(
      checkFirebaseClaims({ ...good, iss: "https://securetoken.google.com/other" }, PROJECT).ok
    ).toBe(false);
    expect(checkFirebaseClaims({ ...good, aud: "other" }, PROJECT).ok).toBe(false);
  });

  it("rejects unverified email", () => {
    expect(checkFirebaseClaims({ ...good, email_verified: false }, PROJECT).ok).toBe(false);
  });

  it("rejects a missing email or subject", () => {
    expect(checkFirebaseClaims({ ...good, email: undefined }, PROJECT).ok).toBe(false);
    expect(checkFirebaseClaims({ ...good, sub: "" }, PROJECT).ok).toBe(false);
  });
});

describe("firebaseOpenId", () => {
  it("fits the varchar(64) openId column even for long uids", () => {
    expect(firebaseOpenId("x".repeat(128)).length).toBeLessThanOrEqual(64);
    expect(firebaseOpenId("uid123")).toBe(firebaseOpenId("uid123"));
    expect(firebaseOpenId("uid123")).not.toBe(firebaseOpenId("uid124"));
  });
});

type Row = { id: number; name: string | null };

function memoryStore(seed: any[] = []) {
  const rows: any[] = [...seed];
  const create = vi.fn(async (data: any) => {
    const row = { id: rows.length + 1, name: data.name, openId: data.openId, email: data.email };
    rows.push(row);
    return row;
  });
  const link = vi.fn(async (id: number, openId: string) => {
    const row = rows.find(r => r.id === id);
    if (row && !row.openId) row.openId = openId;
  });
  const store: FirebaseUserStore<any> = {
    byOpenId: async id => rows.find(r => r.openId === id),
    byEmail: async e => rows.find(r => r.email === e),
    link,
    create,
  };
  return { store, create, link, rows };
}

const identity = { uid: "uid123", email: "customer@example.com", name: "Jane" };

describe("resolveFirebaseUser", () => {
  it("creates a new customer when no account exists", async () => {
    const { store, create } = memoryStore();
    const user = await resolveFirebaseUser(identity, store);
    expect(create).toHaveBeenCalledWith({
      openId: firebaseOpenId("uid123"),
      name: "Jane",
      email: "customer@example.com",
      loginMethod: "firebase",
    });
    expect(user.id).toBe(1);
  });

  it("returns the same account on a repeat sign-in", async () => {
    const { store, create } = memoryStore();
    const first = await resolveFirebaseUser(identity, store);
    const second = await resolveFirebaseUser(identity, store);
    expect(second.id).toBe(first.id);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("asks for the existing password before linking an email/password account", async () => {
    const passwordHash = await bcrypt.hash("old-password-1", 4);
    const { store, link, create } = memoryStore([
      { id: 7, name: "Existing", email: "customer@example.com", openId: null, passwordHash },
    ]);
    await expect(resolveFirebaseUser(identity, store)).rejects.toMatchObject({
      code: "password_required",
    });
    expect(link).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it("rejects a wrong existing password", async () => {
    const passwordHash = await bcrypt.hash("old-password-1", 4);
    const { store, link } = memoryStore([
      { id: 7, name: "Existing", email: "customer@example.com", openId: null, passwordHash },
    ]);
    const err = await resolveFirebaseUser(identity, store, "guess").catch(e => e);
    expect(err).toBeInstanceOf(PasswordLinkError);
    expect(err.code).toBe("wrong_password");
    expect(link).not.toHaveBeenCalled();
  });

  it("links the account on the correct password and keeps it on repeat sign-ins", async () => {
    const passwordHash = await bcrypt.hash("old-password-1", 4);
    const { store, link, create } = memoryStore([
      { id: 7, name: "Existing", email: "customer@example.com", openId: null, passwordHash },
    ]);
    const user = await resolveFirebaseUser(identity, store, "old-password-1");
    expect(user.id).toBe(7);
    expect(link).toHaveBeenCalledWith(7, firebaseOpenId("uid123"));
    const again = await resolveFirebaseUser(identity, store);
    expect(again.id).toBe(7);
    expect(create).not.toHaveBeenCalled();
  });

  it("links an account that came from another sign-in method without a password", async () => {
    const { store, create } = memoryStore([
      { id: 9, name: "Manus user", email: "customer@example.com", openId: "manus-123", passwordHash: null },
    ]);
    const user = await resolveFirebaseUser(identity, store);
    expect(user.id).toBe(9);
    expect(create).not.toHaveBeenCalled();
  });
});
