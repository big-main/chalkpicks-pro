# ChalkPicks AI Provider Fallbacks

ChalkPicks keeps authentication, billing, sports-data integrity, prompt policy, and business logic in its own backend. AI runtimes are provider infrastructure behind the server; browser clients never receive provider keys or gateway master keys.

## Implemented route

`server/_core/llm.ts` now supports an optional private LiteLLM/OpenAI-compatible gateway. Set both `LITELLM_API_URL` and `LITELLM_API_KEY` in the server environment to route `invokeLLM` traffic through the gateway. `LITELLM_MODEL` selects the default model when a call does not provide an explicit model. The URL may be a `/v1` base URL or a full `/chat/completions` endpoint.

When the gateway variables are absent, the existing routing remains active: Ollama for simple requests when healthy, Forge/Gemini for schemas, tools, and complex requests, direct Grok for legacy explicit high-complexity calls, and OpenRouter quota fallback where configured. The legacy `server/services/aiService.ts` routes its OpenAI/Anthropic-based AI-picks operations through the gateway when it is configured and otherwise preserves its direct SDK path.

The navbar status badge reports `LiteLLM` when the gateway is configured. The route is covered by `server/llmGateway.test.ts` for base URLs, full completion URLs, authorization, and legacy model requests.

## Recommended production topology

1. Deploy LiteLLM as a private service with a pinned, tested version and verified image provenance.
2. Keep the gateway behind a private network or authenticated reverse proxy. Do not expose its admin API, master key, or raw Ollama/vLLM ports to the public internet.
3. Store provider credentials only in the gateway/server secret store. Use scoped virtual keys, budgets, rate limits, health checks, fallbacks, redacted logs, and metrics.
4. Canary non-critical requests first and compare output shape, latency, error behavior, token usage, and cost. Keep a feature-flagged rollback to the existing direct route.
5. Add a single inference runtime only when justified: vLLM for GPU throughput or Ollama for simpler controlled self-hosting. Pin model weights and review their individual licenses.

## Tools intentionally not imported into the public website

OpenHands is suitable only for a separately isolated, asynchronous internal automation worker because it can execute shell commands and access workspace credentials. Open WebUI is an optional internal operator/developer console, not the customer application backend; its tool execution and custom license require separate review. Aider is a developer/CI coding assistant and should remain in a review-gated sandbox, never in a customer request path or production credential boundary.

No provider secret, model download, external repository, or production runtime was added by this change. The gateway is opt-in until the server environment is configured and the deployment is independently validated.
