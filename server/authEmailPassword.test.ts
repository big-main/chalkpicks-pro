import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";

const mocks = vi.hoisted(() => ({
  byEmail: vi.fn(),
  createUser: vi.fn(),
  token: vi.fn(),
}));

vi.mock("./db", async importOriginal => {
  const actual = await importOriginal<typeof import("./db")>();
  return {
    ...actual,
    getUserByEmail: mocks.byEmail,
    createUser: mocks.createUser,
  };
});
vi.mock("./_core/sdk", () => ({ sdk: { createSessionToken: mocks.token } }));

import { appRouter } from "./routers";

function makeCaller() {
  const cookies: Array<{ name: string; value: string }> = [];
  const ctx = {
    req: { protocol: "https", headers: {}, hostname: "chalkpicks.live" },
    res: {
      cookie: (name: string, value: string) => cookies.push({ name, value }),
      clearCookie: vi.fn(),
    },
    user: null,
  } as any;
  return { caller: appRouter.createCaller(ctx), cookies };
}

beforeEach(() => {
  Object.values(mocks).forEach(m => m.mockReset());
  mocks.token.mockResolvedValue("session-token");
});

describe("email/password accounts for new customers", () => {
  it("registers a new customer, stores only a bcrypt hash, and issues a session", async () => {
    mocks.byEmail.mockResolvedValue(undefined);
    mocks.createUser.mockImplementation(async (data: any) => ({
      id: 7,
      name: data.name,
      email: data.email,
      passwordHash: data.passwordHash,
      role: "user",
    }));
    const { caller, cookies } = makeCaller();

    const user: any = await caller.auth.register({
      name: "New Customer",
      email: "new@example.com",
      password: "correct-horse-1",
    });

    const stored = mocks.createUser.mock.calls[0][0];
    expect(stored.passwordHash).not.toBe("correct-horse-1");
    expect(await bcrypt.compare("correct-horse-1", stored.passwordHash)).toBe(true);
    expect(user.passwordHash).toBeUndefined();
    expect(cookies.length).toBe(1);
    expect(cookies[0].value).toBe("session-token");
  });

  it("rejects a duplicate email at registration", async () => {
    mocks.byEmail.mockResolvedValue({ id: 1, email: "new@example.com" });
    const { caller } = makeCaller();
    await expect(
      caller.auth.register({
        name: "Again",
        email: "new@example.com",
        password: "correct-horse-1",
      })
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(mocks.createUser).not.toHaveBeenCalled();
  });

  it("logs a registered customer in with the right password", async () => {
    const passwordHash = await bcrypt.hash("correct-horse-1", 4);
    mocks.byEmail.mockResolvedValue({ id: 7, name: "New Customer", passwordHash });
    const { caller, cookies } = makeCaller();

    const user: any = await caller.auth.login({
      email: "new@example.com",
      password: "correct-horse-1",
    });

    expect(user.passwordHash).toBeUndefined();
    expect(cookies.length).toBe(1);
  });

  it("refuses a wrong password without setting a cookie", async () => {
    const passwordHash = await bcrypt.hash("correct-horse-1", 4);
    mocks.byEmail.mockResolvedValue({ id: 7, name: "New Customer", passwordHash });
    const { caller, cookies } = makeCaller();

    await expect(
      caller.auth.login({ email: "new@example.com", password: "wrong-password" })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(cookies.length).toBe(0);
  });

  it("refuses password login for an account that has no password set", async () => {
    mocks.byEmail.mockResolvedValue({ id: 9, name: "Legacy", passwordHash: null });
    const { caller, cookies } = makeCaller();

    await expect(
      caller.auth.login({ email: "legacy@example.com", password: "anything" })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(cookies.length).toBe(0);
  });
});
