# Reusable GitHub Actions Workflows (`gha-templates`)

Hardened, SHA-pinned, reusable GitHub Actions workflows for static and SPA web applications deployed to Firebase Hosting via keyless Google Cloud Workload Identity Federation (OIDC).

## Workflows

| Workflow | Trigger Pattern | Purpose |
| :--- | :--- | :--- |
| [`reusable-web-ci.yml`](.github/workflows/reusable-web-ci.yml) | `pull_request`, `push` | SHA-256 verified Gitleaks secret scan, `npm ci`, lint, unit tests, optional Firestore rules tests, build, and artifact upload |
| [`reusable-playwright-qa.yml`](.github/workflows/reusable-playwright-qa.yml) | `pull_request` (after CI) | Dual-viewport (`1440x900` Desktop & `393x852` Mobile) Playwright + `@axe-core/playwright` WCAG 2.2 AA audit + screenshot artifacts |
| [`reusable-firebase-preview.yml`](.github/workflows/reusable-firebase-preview.yml) | `pull_request` (deploy & cleanup on close) | Keyless GCP WIF OIDC auth, Firebase Hosting PR preview channel (`pr-<num>`), and sticky PR comment with live preview URL |
| [`reusable-firebase-prod.yml`](.github/workflows/reusable-firebase-prod.yml) | **`workflow_dispatch` ONLY** | Zero-cost HITL production deploy gate requiring manual `workflow_dispatch`, `refs/heads/main`, actor allowlist, exact target-ID confirmation, and WIF OIDC deploy |

## Security Baseline

- **Zero Shell Interpolation of Untrusted Input:** Every `inputs.*` and `github.event.*` value is passed via step `env:` and validated before execution—never interpolated directly into `run:` via `${{ ... }}`.
- **Immutable Commit-SHA Pinning:** Every third-party Action is pinned to a full 40-character commit SHA and updated weekly via [`.github/dependabot.yml`](.github/dependabot.yml).
- **Least-Privilege `GITHUB_TOKEN`:** Top-level `permissions: {}` on every workflow; `id-token: write` and `pull-requests: write` are scoped strictly to the exact job that requires them.
- **No `pull_request_target`:** Preview deploy jobs enforce `github.event.pull_request.head.repo.full_name == github.repository` so fork PRs cannot exchange OIDC tokens.
- **Keyless Cloud Auth:** Uses GCP Workload Identity Federation (WIF / OIDC) with short-lived 5-minute access tokens—zero static service account JSON keys.

## Caller Usage Pattern

Always pin callers to a specific 40-character commit SHA of this repository:

```yaml
uses: ceadigital/gha-templates/.github/workflows/reusable-web-ci.yml@<40-char-commit-sha>
```
