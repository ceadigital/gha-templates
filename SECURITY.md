# Security Policy

## Supply-Chain & CI/CD Hardening Guarantees

All workflows in this repository enforce the following controls:

1. **Zero Untrusted `${{ ... }}` Shell Interpolation:** Workflow inputs, PR titles, PR bodies, branch names, and event payloads are bound exclusively through environment variables (`env:`) and validated against strict allowlists before use.
2. **40-Character Commit-SHA Pinning:** All external GitHub Actions are pinned to immutable commit SHAs. Binary tools (such as `gitleaks`) are verified against pinned SHA-256 release checksums before execution.
3. **Zero `pull_request_target`:** Workflows never use `pull_request_target`. OIDC token exchange jobs explicitly verify same-repository PR heads.
4. **Least-Privilege Permissions:** Workflows declare top-level `permissions: {}` and grant minimal job-level permissions (`contents: read`, plus `id-token: write` only on OIDC deploy jobs). `actions/checkout` always sets `persist-credentials: false`.
5. **Explicit Human-in-the-Loop Production Gate:** `reusable-firebase-prod.yml` rejects non-`workflow_dispatch` triggers, verifies `refs/heads/main`, checks an explicit actor allowlist, requires typed target-project confirmation, and pairs with GCP WIF IAM attribute conditions locking production credentials to `refs/heads/main` + `workflow_dispatch`.

## Reporting a Vulnerability

Please open a private GitHub Security Advisory on this repository rather than filing a public issue.
