import { beforeEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

const { invokeLLMMock } = vi.hoisted(() => ({
  invokeLLMMock: vi.fn(),
}));
vi.mock("./_core/llm", () => ({
  invokeLLM: invokeLLMMock,
}));

function context(ip = "198.51.100.10"): TrpcContext {
  return {
    user: null,
    req: {
      headers: { "x-forwarded-for": ip },
      socket: { remoteAddress: ip },
    } as unknown as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
      setHeader: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

describe("ChalkPal assistant", () => {
  beforeEach(() => {
    invokeLLMMock.mockReset();
    invokeLLMMock.mockResolvedValue({
      choices: [
        { message: { content: "A +EV bet has positive expected value." } },
      ],
    });
  });

  it("uses the requested built-in model and bounded GPT token fields", async () => {
    const caller = appRouter.createCaller(context());
    const result = await caller.assistant.ask({
      messages: [{ role: "user", content: "What is +EV?" }],
    });

    expect(result.reply).toContain("+EV");
    expect(invokeLLMMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "gpt-5-mini",
        maxTokens: 400,
        reasoning: { effort: "minimal" },
      })
    );
  });

  it("rejects empty and oversized messages before calling the model", async () => {
    const caller = appRouter.createCaller(context("198.51.100.11"));
    await expect(
      caller.assistant.ask({ messages: [{ role: "user", content: "" }] })
    ).rejects.toThrow();
    await expect(
      caller.assistant.ask({
        messages: [{ role: "user", content: "x".repeat(1001) }],
      })
    ).rejects.toThrow();
    expect(invokeLLMMock).not.toHaveBeenCalled();
  });

  it("returns a safe response when the provider fails without exposing provider details", async () => {
    invokeLLMMock.mockRejectedValueOnce(
      new Error("Bearer sk-live-secret provider 401")
    );
    const caller = appRouter.createCaller(context("198.51.100.12"));
    const result = await caller.assistant.ask({
      messages: [{ role: "user", content: "Can you help?" }],
    });

    expect(result.reply).toContain("/picks");
    expect(result.reply).not.toContain("sk-live");
    expect(result.reply).not.toContain("401");
  });
});
