# Release Runbook

One manual workflow, `.github/workflows/release.yml`, publishes releases to this fork.

## Cutting a release

Actions → **Release** → **Run workflow**, with a `version` such as `0.1.0`. The workflow:

- builds the Linux AppImage (x64, arm64), macOS dmg and zip (arm64, x64) and Windows nsis installer (x64, arm64);
- builds a CLI archive for each entry of `CLI_ARCHIVE_PLATFORM_KEYS`;
- merges the update manifests and writes `SHA256SUMS`;
- publishes `v<version>` with GitHub-generated release notes.

A version with a hyphen (`0.1.0-rc.1`) publishes as a prerelease. Signing is optional; see [Desktop build and signing](#desktop-build-and-signing).

## Release invariants

- **Node pin:** `engines.node` in the root `package.json` must stay exact, because Node SEA builds reject mismatches. There is no macOS x64 CLI archive (SEA is unsupported there); x64 desktop uses Electron.
- **Smoke fixture:** `scripts/fixtures/desktop-launch` is intentionally an old SQLite snapshot that verifies forward migrations on packaged builds. Never regenerate it on schema changes.

## Update feed

How the desktop app finds releases is being reworked in issue #13; this runbook does not describe it.

## Windows payload topology and update validation

Windows packages the bundled server and its unpacked native modules in `resources/server.asar` (+ `server.asar.unpacked`) and embeds the matching-architecture Linux CLI archive as `resources/wsl-runtime.tar.gz` + SHA-256 sidecar (passed via `--wsl-runtime`). Avoid whole-package smart unpacking (keeps unpacked file counts and NSIS differential blockmaps bounded). `scripts/build-desktop-artifact.ts` enforces all structural, native-load, and WSL archive checks at build time.

## Desktop build and signing

`vp run dist:desktop:artifact` runs natively on Linux, macOS and Windows. Without signing env it produces unsigned artifacts and never fails; Linux builds an AppImage by default and is never signed. Signing is detected from env:

- **macOS:** signs when `CSC_LINK` (base64 `.p12`) and `CSC_KEY_PASSWORD` are set, and notarizes when `APPLE_API_KEY` (raw `.p8`), `APPLE_API_KEY_ID` and `APPLE_API_ISSUER` are also set.
- **Windows:** signs through electron-builder's signtool when `WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD` are set.
- **macOS passkeys (optional):** the in-app browser's passkey entitlements need `T3CODE_APPLE_TEAM_ID`, `T3CODE_MACOS_PROVISIONING_PROFILE` and `T3CODE_MAC_PASSKEY_RP_DOMAINS`. The packager only enables entitlements the provisioning profile grants.

The standalone CLI archive follows the same rule. The Windows `t3.exe` ships unsigned. On macOS it is signed ad hoc, or with the Developer ID identity in `T3CODE_CLI_MAC_SIGN_IDENTITY`, and notarized only when `APPLE_API_KEY*` is set.
