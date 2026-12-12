# AI Runtime Evaluation for ChalkPicks Pro

This note records the external sources reviewed before implementing the optional gateway adapter. The conclusion was to keep ChalkPicks application logic in its own backend, use a private OpenAI-compatible gateway as the provider control plane, and keep privileged coding agents out of the public request path.

## Runtime candidates

- **LiteLLM** — recommended first gateway candidate. It provides a self-hosted OpenAI-compatible proxy with provider routing, fallbacks, virtual keys, budgets, rate limits, guardrails, metrics, and deployment guidance. Review the enterprise subtree license separately from the MIT-covered repository content.
  - Repository: https://github.com/BerriAI/litellm
  - Proxy deployment: https://docs.litellm.ai/docs/proxy/deploy
  - Virtual keys: https://docs.litellm.ai/docs/proxy/virtual_keys
  - Supported endpoints: https://docs.litellm.ai/docs/supported_endpoints

- **Ollama** — optional private inference runtime for a dedicated CPU/GPU host or hosted cloud API. Its local API has no authentication by default and its OpenAI compatibility is partial, so it must remain behind the ChalkPicks backend/private network. Model licenses are separate from the MIT runtime license.
  - Repository: https://github.com/ollama/ollama
  - OpenAI compatibility: https://docs.ollama.com/api/openai-compatibility
  - Authentication: https://docs.ollama.com/api/authentication
  - Security policy: https://github.com/ollama/ollama/blob/main/SECURITY.md

- **vLLM** — optional GPU-oriented production inference runtime. It supports HTTP serving, Docker, OpenAI-compatible APIs, and scaling integrations. Distributed control traffic is insecure by default and must stay on trusted internal networks.
  - Repository: https://github.com/vllm-project/vllm
  - Online serving: https://docs.vllm.ai/en/stable/serving/online_serving/
  - Security: https://docs.vllm.ai/en/latest/usage/security.html
  - Release process: https://docs.vllm.ai/en/stable/contributing/release_process/

## Adjacent tools, not public website backends

- **OpenHands** can execute shell commands and access workspace/network resources. Use only as an isolated, asynchronous internal automation worker with strict budgets, least-privilege credentials, sandboxing, and audit logs.
  - Repository: https://github.com/OpenHands/OpenHands
  - Self-hosting: https://github.com/OpenHands/OpenHands/blob/main/docs/SELF_HOSTING.md
  - Agent Server gateway: https://docs.openhands.dev/sdk/guides/agent-server/openai-gateway

- **Open WebUI** is an internal operator/developer workspace rather than a replacement for ChalkPicks authentication, billing, sports-data pipelines, or domain logic. Review its custom branding condition and tool/code-execution surface before any white-label deployment.
  - Repository: https://github.com/open-webui/open-webui
  - Production deployment: https://docs.openwebui.com/enterprise/deployment/
  - Hardening: https://docs.openwebui.com/getting-started/advanced-topics/hardening/

- **Aider** is a terminal-first developer/CI coding agent. Keep it in a review-gated sandbox; do not expose it to customer requests or production credentials.
  - Repository: https://github.com/Aider-AI/aider
  - Documentation: https://aider.chat/docs/
  - Scripting: https://aider.chat/docs/scripting.html
  - Browser mode: https://aider.chat/docs/usage/browser.html

## Implementation decision

ChalkPicks now supports an opt-in server-side LiteLLM route through `LITELLM_API_URL`, `LITELLM_API_KEY`, and `LITELLM_MODEL`. The existing provider chain remains unchanged when those variables are absent. Legacy AI-picks service functions also route through `invokeLLM` when the gateway is configured, while retaining their direct SDK path as a rollback. No provider key, model download, external repository, or production secret was added.
