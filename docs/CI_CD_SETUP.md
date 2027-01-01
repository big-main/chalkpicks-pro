# CI/CD

ChalkPicks uses GitHub Actions. The default branch is `main`.

## Required checks

Workflow: [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)

On pushes and pull requests to `main`:

1. `pnpm install --frozen-lockfile`
2. `pnpm check` — TypeScript
3. `pnpm lint` — ESLint
4. `pnpm build` — Vite client + esbuild server bundle
5. Vitest unit tests, excluding live-provider suites that need external credentials

Local equivalent:

```bash
pnpm install
pnpm check
pnpm lint
pnpm build
pnpm test
```

## Other workflows

| Workflow                | File                                            | Role                                                                          |
| ----------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------- |
| Docker image            | `.github/workflows/docker-image.yml`            | Production container build                                                    |
| Android                 | `.github/workflows/android.yml`                 | Capacitor Android assemble                                                    |
| iOS                     | `.github/workflows/ios.yml`                     | Simulator compile                                                             |
| Codacy                  | `.github/workflows/codacy.yml`                  | Security scan                                                                 |
| Weekly dependency audit | `.github/workflows/weekly-dependency-audit.yml` | Dependency review                                                             |
| Scheduled jobs          | `.github/workflows/scheduled-jobs.yml`          | Calls `/api/scheduled/*` when `APP_URL` and `SCHEDULER_SECRET` are configured |

## Scheduled jobs

`scheduled-jobs.yml` needs:

- Repository variable `APP_URL` (canonical origin, for example `https://chalkpicks.live`)
- Repository secret `SCHEDULER_SECRET` (same value as the app)

If either value is missing, the workflow exits successfully after logging a skip. That keeps unconfigured forks and default-branch placeholders from failing every day.

Do not treat a green skip as proof that production cron is running.
