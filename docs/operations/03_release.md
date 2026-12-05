# Release Runbook

One manual workflow, `.github/workflows/release.yml`, publishes releases to this fork. Atelier ships Linux only: an x64 and an arm64 AppImage, plus the matching CLI archives.

## Cutting a release

Actions → **Release** → **Run workflow**, with a `version` such as `0.1.0`. It builds the AppImages and CLI archives natively and publishes `v<version>` with GitHub-generated notes, which list merged PR titles. The `cli` matrix must match `CLI_ARCHIVE_PLATFORM_KEYS` in `packages/shared/src/cliRelease.ts`.

A version with a hyphen (`0.1.0-rc.1`) publishes as a prerelease. AppImages are never signed.

## Release invariants

- **Node pin:** `engines.node` in the root `package.json` must stay exact, because Node SEA builds reject mismatches.
- **Smoke fixture:** `scripts/fixtures/desktop-launch` is intentionally an old SQLite snapshot that verifies forward migrations on packaged builds. Never regenerate it on schema changes.
