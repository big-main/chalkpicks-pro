import { beforeEach, describe, expect, it, vi } from "vitest";

describe("LiteLLM gateway routing", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("routes invokeLLM through the configured gateway and maps legacy model requests", async () => {
    vi.stubEnv("LITELLM_API_URL", "https://llm.internal.example/v1");
    vi.stubEnv("LITELLM_API_KEY", "gateway-test-key");
    vi.stubEnv("LITELLM_MODEL", "chalkpicks-default");

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "gateway-response",
          created: 1,
          model: "chalkpicks-default",
          choices: [
            {
              index: 0,
              message: { role: "assistant", content: "gateway result" },
              finish_reason: "stop",
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const { getLlmStatus, invokeLLM } = await import("./_core/llm");
    const result = await invokeLLM({
      model: "grok-4",
      messages: [{ role: "user", content: "test" }],
    });

    expect(result.choices[0]?.message.content).toBe("gateway result");
    expect(getLlmStatus().provider).toBe("litellm");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://llm.internal.example/v1/chat/completions",
      expect.objectContaining({
        headers: expect.objectContaining({
          authorization: "Bearer gateway-test-key",
        }),
        body: expect.stringContaining('"model":"grok-4"'),
      })
    );
  });

  it("accepts a full chat completions URL without duplicating the path", async () => {
    vi.stubEnv(
      "LITELLM_API_URL",
      "https://llm.internal.example/v1/chat/completions"
    );
    vi.stubEnv("LITELLM_API_KEY", "gateway-test-key");

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "gateway-response",
          created: 1,
          model: "gemini-2.5-flash",
          choices: [
            {
              index: 0,
              message: { role: "assistant", content: "ok" },
              finish_reason: "stop",
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const { invokeLLM } = await import("./_core/llm");
    await invokeLLM({ messages: [{ role: "user", content: "test" }] });

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://llm.internal.example/v1/chat/completions"
    );
  });
});
