# GitHub Actions workflows

Current workflow files live in [`.github/workflows/`](../.github/workflows/). Setup and local equivalents are documented in [CI_CD_SETUP.md](./CI_CD_SETUP.md).

| File                          | Trigger                 | Purpose                                                |
| ----------------------------- | ----------------------- | ------------------------------------------------------ |
| `ci.yml`                      | push/PR to `main`       | Typecheck, lint, production build, unit tests          |
| `docker-image.yml`            | push/PR                 | Build the production container                         |
| `android.yml`                 | push/PR                 | Assemble the Capacitor Android app                     |
| `ios.yml`                     | push/PR                 | Compile the iOS simulator build                        |
| `codacy.yml`                  | push/PR                 | Security scan                                          |
| `weekly-dependency-audit.yml` | schedule                | Weekly dependency audit                                |
| `scheduled-jobs.yml`          | daily schedule / manual | POST to `/api/scheduled/*` when secrets are configured |
| `chalkpicks-ai-agent.yml`     | repository automation   | AI code/QA agent                                       |
| `chalkpicks-auto-fix-pr.yml`  | repository automation   | Auto-fix pull requests                                 |
| `cockroach-staging-smoke.yml` | staging smoke           | Optional Cockroach sidecar check; skips if the staging URL secret is unset |

The old `build.yml` / `tests.yml` npm examples are obsolete. Use `ci.yml` as the source of truth.
