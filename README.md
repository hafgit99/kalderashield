<div align="center">

<img src="public/app-icon.png" alt="KalderaShield app icon" width="112" />

# KalderaShield

**The Offline-First, Zero-Knowledge Security Vault & Password Manager**

*Local-first cryptographic sovereignty with NIST Post-Quantum protection (FIPS 203 & FIPS 204) for Desktop (Windows, Linux, macOS), Android, and Browser Extensions.*

<br />

[![Get it from Microsoft Store](https://img.shields.io/badge/Microsoft_Store-Windows_10_%2F_11_(Signed_MSIX)-0078D4?style=for-the-badge&logo=microsoft&logoColor=white)](https://apps.microsoft.com/detail/9P5HS0KS6JXH)
[![Chrome Web Store](https://img.shields.io/badge/Chrome_Web_Store-Chrome_%C2%B7_Brave_%C2%B7_Edge-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/kalderashield/oaeaklikcpdikgdeopmfibjljpdhjbfk)
[![Firefox Add-ons](https://img.shields.io/badge/Firefox_Add--ons-Official_AMO_Signed-FF7139?style=for-the-badge&logo=firefox&logoColor=white)](https://addons.mozilla.org/firefox/addon/kalderashield-extension/)
[![GitHub Releases](https://img.shields.io/badge/GitHub_Releases-Linux_%C2%B7_macOS_%C2%B7_Android_%C2%B7_v7.2.5-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/hafgit99/kalderashield/releases/latest)

<br />

[🌐 Website](https://kalderashield.com) • [✍️ Code Signing Policy](CODE_SIGNING_POLICY.md) • [🛡️ Security Policy](SECURITY.md) • [📜 Changelog](CHANGELOG.md) • [🤝 Contributing](CONTRIBUTING.md)

<br />

<img src="docs/assets/app-screenshot.png" alt="KalderaShield vault interface showing the folder sidebar, smart folders, item list and the security dashboard with the virtual protection score and cryptography shield details." width="880" />

<sub>KalderaShield — local vault workspace with smart folders, security dashboard, and live cryptography &amp; post-quantum protection status. Regenerate with <code>node scripts/capture-app-screenshot.cjs</code>.</sub>

<br />

[![Release](https://img.shields.io/badge/Release-v7.2.5-1d4ed8?style=flat-square)](https://github.com/hafgit99/kalderashield/releases/latest)
[![Extension](https://img.shields.io/badge/Extension-v7.2.5.3-0f766e?style=flat-square)](https://chromewebstore.google.com/detail/kalderashield/oaeaklikcpdikgdeopmfibjljpdhjbfk)
![Post-Quantum](https://img.shields.io/badge/Post--Quantum-ML--KEM--768_·_ML--DSA--65-0d9488?style=flat-square)
![Unit Tests](https://img.shields.io/badge/Unit_Tests-2%2C655_Passed_(281_Files)-success?style=flat-square&logo=vitest)
![Fuzz Tests](https://img.shields.io/badge/Fuzz_Tests-37_Passed_(9_Files)-success?style=flat-square&logo=vitest)
![Coverage Gate](https://img.shields.io/badge/Coverage_Gate-%E2%89%A590%25_Lines_·_%E2%89%A580%25_Branches-brightgreen?style=flat-square&logo=vitest)
![Mutation Testing](https://img.shields.io/badge/Mutation_Testing-8_Stryker_Suites_·_90.8%25_Peak-blue?style=flat-square&logo=stryker)
![TypeScript](https://img.shields.io/badge/TypeScript-0_Errors-blue?style=flat-square&logo=typescript)
![i18n](https://img.shields.io/badge/i18n-12_Languages_·_1%2C341_Keys-purple?style=flat-square)
![License](https://img.shields.io/badge/License-Apache_2.0-orange?style=flat-square)

<sub>Badges reflect measured repository outputs and CI-enforced gates, not marketing estimates. Every number below can be reproduced locally via the commands in [Verification &amp; Testing](#verification--testing).</sub>

[![OpenSSF Best Practices](https://www.bestpractices.dev/projects/14390/badge)](https://www.bestpractices.dev/projects/14390)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/hafgit99/kalderashield/badge)](https://scorecard.dev/viewer/?uri=github.com/hafgit99/kalderashield)
[![CodeQL](https://github.com/hafgit99/kalderashield/actions/workflows/codeql.yml/badge.svg)](https://github.com/hafgit99/kalderashield/actions/workflows/codeql.yml)
[![CI](https://github.com/hafgit99/kalderashield/actions/workflows/ci.yml/badge.svg)](https://github.com/hafgit99/kalderashield/actions/workflows/ci.yml)

[Key Features](#-key-features) • [Post-Quantum Security](#-post-quantum-cryptography-nist-fips-203--fips-204) • [Audit Status](#-security-review-and-external-audit-status) • [Platforms](#-platform-matrix) • [Test Metrics](#test-metrics-summary) • [Build & Verify](#verification--testing) • [Documentation](#-documentation-index)

</div>

---

## 🌟 Overview

**KalderaShield** is a local-first, zero-knowledge password manager and passkey vault engineered for complete data sovereignty. Built with **React 19, TypeScript, Rust (Tauri 2), WebCrypto, wa-sqlite (OPFS), NIST Post-Quantum Cryptography (FIPS 203 & FIPS 204), and Manifest V3 WebExtensions**, KalderaShield ensures that your master keys, credentials, passkeys, secure notes, and attachments remain strictly on your device under your control.

Unlike cloud-dependent password managers exposed to server breaches and key-escrow risks, KalderaShield combines **per-item AES-256-GCM encryption**, **HKDF-SHA256 key isolation**, **hybrid post-quantum TLS & release signing**, **closed Shadow DOM extension isolation**, and **hardware-backed biometric / FIDO2 unlock**.

---

## 🛡️ Security Review and External Audit Status

KalderaShield publishes its threat model, security architecture notes, reproducible CI quality gates, and an audit scope document prepared for an independent assessment. **As of December 2026, this repository does not publish a completed independent third-party security audit report.** The scope document is preparation material, not an audit result.

Earlier numerical scores and closure counts in historical reports were maintainer self-assessments of older snapshots; they are not independent certifications or an external audit of `v7.2.5`. See [Security Review Status](docs/SECURITY_REVIEW_STATUS_2026.md), [Threat Model](docs/THREAT_MODEL.md), and the [External Audit Scope](docs/EXTERNAL_AUDIT_SCOPE_EN.md).

What *is* independently verifiable right now is the engineering evidence below: every number in the [Test Metrics Summary](#test-metrics-summary) comes from reproducible commands run on every push and pull request in CI, and every release publishes CycloneDX SBOMs, Sigstore Cosign keyless signatures, SLSA build provenance attestations, and NIST FIPS 204 ML-DSA-65 post-quantum signatures.

---

## ✨ Key Features

### 🔐 Zero-Knowledge Cryptography & Storage
- **Per-Item Key Isolation**: Every vault record (logins, payment cards, identities, secure notes, passkeys, attachments) is encrypted using a unique 256-bit `AES-256-GCM` key derived via `HKDF-SHA256` (`salt = itemId`).
- **Argon2id KDF**: New vaults use runtime-specific profiles — Tauri native (Desktop/Android) uses **64 MiB memory, 4 iterations, 2 lanes**; Web/WASM uses **32 MiB, 3 iterations, 1 lane**. Parameters are stored in vault metadata so existing vaults remain deterministic across upgrades.
- **At-Rest Field Masking**: SQLite rows mask sensitive columns (`title`, `username_db`, `password_db`, `notes_db`) with static placeholders (`[encrypted: aes-256-gcm]`); real metadata exists exclusively inside authenticated ciphertext envelopes.
- **Encrypted File Attachments (Up to 250 MB / Card)**: Attach PDFs, images, TXT/JSON notes, SSH/PEM keys, ZIP archives, videos, or any other file extension directly to any vault card (`src/lib/attachments.ts`). Each file uses a unique `HKDF-SHA256` subkey derived from the active Argon2id vault key, `AES-256-GCM` with a unique 96-bit CSPRNG IV, and `AAD v1` binding (`kalderashield-attachment-aad-v1|id=<id>`) with `0 B/s` cloud upload, zero storage quotas, and inclusion in encrypted `.KalderaShield` backups.
- **Zero-Knowledge Emergency Recovery**: 24-word BIP-39 Recovery Key generation with offline emergency recovery kit export.
- **Ephemeral Zero-Knowledge Share Links**: Client-side encrypted sharing (`#share=<ciphertext>&s=<salt>`) where decryption keys are derived solely from the share password and never leave the URL fragment.

### ⚛️ Post-Quantum Cryptography (NIST FIPS 203 & FIPS 204)
- **Hybrid PQ TLS 1.3 (`ML-KEM-768`, NIST FIPS 203)**: Custom pure-Rust `rustls` `CryptoProvider` (`src-tauri/src/pq_tls.rs`) prioritizes hybrid `X25519MLKEM768` and `secp256r1MLKEM768` ahead of classical ECDHE for desktop update checks, HIBP breach checks, and encrypted cloud sync — mitigating *Harvest Now, Decrypt Later* (HNDL) threats with zero C/CMake toolchain dependency.
- **Hybrid PQ Release Signing (`ML-DSA-65`, NIST FIPS 204)**: Every release binary, package, and `SHA256SUMS.txt` ships with a detached `.pqsig` ML-DSA-65 signature alongside Sigstore Cosign keyless (`.sigstore.json`), Tauri minisign (`.sig`), and SLSA provenance attestations, verified automatically by the desktop updater (`src-tauri/src/pq_sig.rs`).
- **Quantum-Resistant Symmetric Vault Core**: 256-bit `AES-256-GCM` retains a 128-bit effective security margin against Grover's algorithm alongside `Argon2id` and `HKDF-SHA256`.
- **In-App Post-Quantum Visibility**: Users can inspect live Post-Quantum TLS, Release Signature, and Vault Cipher status directly inside the Cryptography Shield panel and Settings across all 12 languages.

### 🔌 Browser Extension Companion (Manifest V3 · `v7.2.5.3`)
- **Official Browser Stores (Chrome & Firefox)**: Publicly listed on both the [Chrome Web Store](https://chromewebstore.google.com/detail/kalderashield/oaeaklikcpdikgdeopmfibjljpdhjbfk) and [Mozilla Add-ons (AMO)](https://addons.mozilla.org/firefox/addon/kalderashield-extension/) (`v7.2.5.3`) with one-click install, automatic updates, and zero data collection. Edge and Safari packages are also published on GitHub Releases.
- **Zero-Config Automatic Native Host Registration & Encrypted Loopback IPC**: Desktop startup automatically registers `com.kalderashield.desktop` for Chrome, Edge, Brave, Chromium, and Firefox (`src-tauri/src/native_host_register.rs`) and communicates over an `XChaCha20-Poly1305` HKDF loopback session channel (`49155..=49165`).
- **Full Mozilla PSL eTLD+1 Domain Guard**: Embedded SHA-256-pinned Mozilla Public Suffix List (10,000+ rules including wildcard and exception semantics) prevents cross-site credential leaks and flags lookalike/homograph domains.
- **Closed Shadow DOM Isolation, Inline Shield Badges & Auto-Save**: Collision-aware inline autofill badges, 16/20/24-character password generators, and phishing alerts render inside closed Shadow DOM layers (zero light-DOM interference), alongside new-signup auto-save and password-change update prompts guarded when the vault is locked.
- **Live 12-Language Sync & Passkey Relay**: WebAuthn passkey relay (`MAIN`/`ISOLATED` world bridge) with `credProps: { rk: true }` and writable `toJSON` compatibility (GitHub and modern FIDO2 relying parties), plus instant popup-to-page language synchronization via `chrome.storage.local` across all 12 supported locales.

### 📱 Android Native Hardware Protection (`v7.2.5`)
- **Hardware-Backed Biometrics**: `AndroidKeyStore` non-exportable auth-bound keys verified via `BiometricPrompt` `CryptoObject`.
- **Android 14+ Passkey Provider & Encrypted Autofill**: Native Credential Manager passkey integration and `KalderaShieldAutofillService` transporting credentials over hardware AES-256-GCM encrypted `SecureTempFileStorage` + `FileProvider` URIs instead of plain `Intent` extras.
- **Multi-ABI Signed APKs, Reproducibility & Opt-In Updates**: Signed `universal`, `arm64-v8a`, `armeabi-v7a`, and `x86_64` APKs aligned for 16 KB page sizes (API 36), zero `DEPENDENCY_INFO_BLOCK`, opt-in manual update checks (zero background network traffic on startup), `FLAG_SECURE` screen protection, and reproducible builds ready for F-Droid and Huawei AppGallery.

### 🔑 Hardware-Bound Unlock & Security Keys
- **Windows (TPM 2.0 via Windows Hello)**, **macOS (Secure Enclave via Touch ID)**, **Android (`AndroidKeyStore`)**, and **FIDO2 / YubiKey (e.g., YubiKey 5, firmware 5.3+ with WebAuthn PRF)**.
- **Portability Invariant**: Hardware binding is strictly a convenience wrapping layer — canonical vault key derivation always remains **Master Password + Secret Key via Argon2id**, so losing a device or resetting a TPM never locks you out of your backups.

### 🌐 Internationalization (i18n)
Full localization across **12 languages**, verified at **100% key parity (1,341 keys × 12 locales)** by `npm run i18n:audit`:  
**Turkish (TR) • English (EN) • German (DE) • French (FR) • Spanish (ES) • Italian (IT) • Portuguese (PT) • Russian (RU) • Japanese (JA) • Chinese (ZH) • Korean (KO) • Arabic (AR)**.

---

## 💻 Platform Matrix

All published artifacts ship on [GitHub Releases](https://github.com/hafgit99/kalderashield/releases/latest) with `SHA256SUMS.txt`, Sigstore Cosign keyless bundles (`.sigstore.json`), NIST FIPS 204 ML-DSA-65 post-quantum signatures (`.pqsig`), SLSA build provenance attestations, and CycloneDX SBOMs (`npm-sbom.json`, `cargo-sbom.json`).

| Platform | Published Artifacts (`v7.2.5`) | Security & Signing Status |
|---|---|---|
| **Linux Desktop** | `AppImage`, `DEB`, `RPM` (+ Tauri `.sig`, Cosign `.sigstore.json`, ML-DSA-65 `.pqsig`) | 🔒 Verified — PipeWire/D-Bus screen recording shield, Tauri + ML-DSA-65 updater verification |
| **Windows Desktop** | **[Microsoft Store (Signed MSIX)](https://apps.microsoft.com/detail/9P5HS0KS6JXH)** (recommended) + GitHub `NSIS (.exe)`, `MSI (.msi)`, `Portable (.exe)` (+ Tauri `.sig`, Cosign, `.pqsig`, `SHA256SUMS.txt`) | 🔒 **Microsoft Store MSIX is signed by Microsoft (zero SmartScreen warning, automatic updates).** Direct GitHub `.exe`/`.msi` installers remain unsigned for Authenticode — verify with `SHA256SUMS.txt` & `.pqsig`. See [Code Signing Policy](CODE_SIGNING_POLICY.md) |
| **macOS Desktop** | `KalderaShield_7.2.5_x64.dmg` (Intel `x86_64`, Rosetta 2 on M1–M4) + `SHA256SUMS-MacOs.txt`, `USAGE-MacOs.txt`, `KULLANIM-MacOs.txt` | ⚠️ **Ad-hoc signed (not notarized)** — no Apple Developer ID yet; Gatekeeper warns on first launch (follow `USAGE-MacOs.txt` / `KULLANIM-MacOs.txt` & verify `SHA256SUMS-MacOs.txt`). Auto-update signing disabled. |
| **Android Mobile** | Signed APKs (`universal`, `arm64-v8a`, `armeabi-v7a`, `x86_64`), signed `.aab`, + `android-latest.json` | 🔒 Signed & Verified — 16 KB aligned, API 36, zero `DEPENDENCY_INFO_BLOCK`, AndroidKeyStore, Passkeys, Autofill, `FLAG_SECURE` |
| **Browser Extensions** | **[Chrome Web Store](https://chromewebstore.google.com/detail/kalderashield/oaeaklikcpdikgdeopmfibjljpdhjbfk)**, **[Firefox Add-ons (AMO)](https://addons.mozilla.org/firefox/addon/kalderashield-extension/)**, Edge & Safari `.zip` on GitHub Releases | 🔒 Verified — Manifest V3, Closed Shadow DOM, automatic desktop Native Messaging registration, full Mozilla PSL eTLD+1 |

**Release fail-closed policy (Y-19):** Platform publishing and signing posture are enforced by `scripts/security-release-signing-gate.cjs` and `desktop:release:signing:report --require-signed`. Check the [releases page](https://github.com/hafgit99/kalderashield/releases) for the exact asset manifest of any version and follow the [Download & Verification Hub](https://kalderashield.com/download/) to verify SHA-256, Cosign, and ML-DSA-65 `.pqsig` signatures.

---

## 📊 Verification, Testing & Quality Gates

KalderaShield enforces defense-in-depth verification spanning unit tests, property-based fuzzing, Playwright E2E tests, Stryker mutation testing, Rust native & PQ-signature tests, CodeQL SAST, cargo-deny, and 14 website quality gates.

### Test Metrics Summary

Reproducible locally with `npm run typecheck`, `npm run test:unit`, `npm run test:coverage`, `npm run test:fuzz`, `npm run test:e2e:chromium`, `npm run i18n:audit`, `npm run site:check`, and `cargo test`.

| Metric | Result | Status | Framework / Tool |
|---|---|---|---|
| **TypeScript Typecheck** | **`0 errors`** | ✅ 100% Clean | `tsc --noEmit` |
| **ESLint** | **`0 errors, 52 warnings`** | ✅ 0 Errors (pre-existing React Hooks / type-import warnings) | ESLint 10 flat config |
| **Unit & Integration Suite** | **`2,655 tests across 281 files`** | ✅ 100% Green | Vitest 5 / React Testing Library |
| **Property-Based Fuzz Tests** | **`37 tests across 9 files`** | ✅ 100% Green | `fast-check` v5 |
| **End-to-End (E2E) Suites** | **Chromium CI smoke gate (`e2e-smoke`)** | ✅ Green (Firefox & WebKit runnable locally) | Playwright |
| **Mutation Testing** | **`8 specialized Stryker suites · 90.84% peak`** | ✅ Measured & Gated | `@stryker-mutator/core` v10 |
| **Rust Backend & PQ-Sig Tests** | **`124 unit tests` (`120` core + `4` `pq-sig`)** | ✅ 100% Green (`cargo clippy -D warnings` + `cargo deny`) | `cargo test` (Tauri 2) |
| **Coverage Thresholds (CI-enforced)** | **`≥90% Lines · ≥88% Stmts · ≥85% Funcs · ≥80% Branches`** | ✅ Enforced on every PR | Vitest V8 Coverage |
| **App Localization Parity** | **`12 locales × 1,341 keys — 100% parity`** | ✅ PASS | `npm run i18n:audit` |
| **Website v2 Quality Gates (Live)** | **`109 static pages · 12 locales · 10 gates`** | ✅ PASS | `check-v2.cjs` / `check-claims.cjs` / `check-mobile.cjs` |
| **Website v1 Quality Gates (Legacy)** | **`289 static pages · 12 locales · 14 checks`** | ✅ PASS | `npm run site:check` |

**What CI runs on every PR** (`.github/workflows/ci.yml` & `.github/workflows/codeql.yml`): `typecheck`, `unit-tests` (with V8 coverage thresholds), `e2e-smoke` (Playwright Chromium + site v2 mobile layout check), `rust-tests` (`cargo check`, `cargo test`, `cargo clippy --all-targets -- -D warnings`, `cargo deny`), `security` (CSP, hardening, release signing, Argon2 bounds parity, fuzz tests, `deadcode:audit` via `knip`), `website-gates` (`site:check`), `website-v2-gates` (`check-v2.cjs` + `check-claims.cjs`), and `CodeQL` (JavaScript/TypeScript + Rust).

---

### 🎭 End-to-End (E2E) Cryptographic & Workflow Testing (`Playwright`)

Browser-level integration testing verifies client-side zero-knowledge cryptography, SQLite persistence, and UI flows in a real browser engine (Chromium is the CI gate; Firefox and WebKit projects are configured in `playwright.config.ts` for local runs via `npm run test:e2e`):

| E2E Feature Scenario | Target Flow & Security Verification | Status |
|---|---|---|
| **Payment Cards & Field Masking** | AES-256-GCM encryption of card numbers, CVV/PIN masking with unmask toggle, persistence across reloads | ✅ Verified |
| **Passkeys & WebAuthn Credentials** | Hardware passkey credential ID storage, RP domain association, and detail panel rendering | ✅ Verified |
| **Zero-Knowledge Share URLs** | Client-side ephemeral URL generation (`#share=<ciphertext>&s=<salt>`), hash-fragment decryption, password prompt, and one-click vault import | ✅ Verified |
| **Custom Tagging & Categorization** | Multi-tag creation, visual chips, and tag-based vault filtering | ✅ Verified |
| **Theme & UI Preferences** | Dynamic palette switching and state persistence across full browser reloads | ✅ Verified |

---

### 🌪️ Property-Based Fuzz Testing (`fast-check`)

Fuzz testing runs randomized, property-bounded iterations per suite to uncover parser panics, encoding edge cases, and ReDoS risks:

| Fuzz Suite | Target Module | Security Boundaries Tested |
|---|---|---|
| `share.fuzz.test.ts` | `src/lib/share.ts` | Base64URL round-trips, AES-GCM share URLs, corrupted hash fragments, tampered payloads |
| `otp.fuzz.test.ts` | `src/lib/otp.ts` | Base32 decoding resilience, HMAC-SHA1/256/512, 6/7/8 digits, 15–300s period limits, URI parsing |
| `recoveryKey.fuzz.test.ts` | `src/lib/recoveryKey.ts` | 24-word BIP-39 phrase validity, 8-bit SHA-256 checksum detection, bit-flip detection |
| `fuzzySearch.fuzz.test.ts` | `src/lib/fuzzySearch.ts` | Unicode normalization, diacritic stripping, Damerau-Levenshtein axioms, ReDoS safety |
| `backupValidation.fuzz.test.ts` | `src/lib/backupValidation.ts` | >100 MB file rejection, non-object JSON rejection, arbitrary schema parsing |
| `encryption.fuzz.test.ts` | `src/lib/encryption.ts` | Arbitrary JSON envelopes, malformed KDF params, portable memory floor enforcement |
| `importer.fuzz.test.ts` | `src/lib/importer.ts` | CSV & Universal JSON round-trip import integrity, malformed array normalization |
| `attachments.fuzz.test.ts` | `src/lib/attachments.ts` | Non-AES-256-GCM algorithm rejection, missing cryptographic metadata handling |
| `syncProviders.fuzz.test.ts` | `src/lib/sync/s3Provider.ts`, `src/lib/sync/webdavProvider.ts` | Strict origin enforcement, HTTPS/loopback policy, typed `SyncError` failures |

---

### 🧬 Mutation Testing (`Stryker Mutator`)

Eight dedicated Stryker suites inject deliberate source mutants to ensure tests actively kill regressions (full baselines in [docs/QUALITY_GATES.md](docs/QUALITY_GATES.md)):

| Mutation Gate | Suite Config | Measured Score | Mutants |
|---|---|---:|---:|
| Storage Bridges (`desktopStorage`, `secureStorage`) | `stryker.storage.conf.mjs` | **90.84%** | 131 |
| Storage Orchestration (`storage.ts`) | `stryker.storage-orchestration.conf.mjs` | **88.43%** | — |
| Importer Helpers (`csvParser`, `fileDecoder`) | `stryker.importer-helpers.conf.mjs` | **87.85%** | — |
| Security (`share`, `recoveryKey`, `backupValidation`, `vaultDatabaseFormat`) | `stryker.security.conf.mjs` | **86.15%** | 533 |
| Core Crypto (`diceware`, `otp`, `random`, `secretKey`, …) | `stryker.conf.mjs` | **81.74%** | — |
| Search & Smart Folders (`fuzzySearch`, `tags`, …) | `stryker.search.conf.mjs` | **81.33%** | 1,082 |
| Importer (`importer.ts`) | `stryker.importer.conf.mjs` | **80.35%** | — |
| SQLite OPFS Storage (`sqlite_opfs`, wa-sqlite layers) | `stryker.storage-sqlite.conf.mjs` | **58.62%** | 1,638 |

---

### ⚡ Isolated Stress & Scale Testing

KalderaShield includes a standalone synthetic stress-test suite (`vitest.stress.config.ts`, `tests/stress/`) designed to measure throughput, latency (`p50`/`p95`/max), and memory stability under heavy loads without ever touching a real vault, Tauri storage, or the network. Reports are written locally to `release-local/stress-report/` (gitignored), and the suite stays isolated from CI's unit-test gate.

| Stress Suite | Target Modules | Scale Exercised (`quick` → `heavy`) |
|---|---|---|
| `vault-scale-and-search.stress.test.ts` | `webcrypto.ts`, `fuzzySearch.ts` | Per-item HKDF-SHA256 + AES-256-GCM encrypt/decrypt (`250 → 1,500` items); multi-field fuzzy search (`1,500 → 10,000` items, `40 → 250` queries) |
| `attachments-large-files.stress.test.ts` | `attachments.ts`, `backupValidation.ts` | In-memory round-trips (`1 MB → 250 MB`), 1-bit tamper & AAD v1 swap rejection, exact `250 MB` limit enforcement |
| `backup-import-pipeline.stress.test.ts` | `importer.ts`, `backupValidation.ts` | Quoted/multiline CSV & JSON imports (`1,000 → 10,000` rows), v7 envelope validation, `100 MB + 1 B` rejection |
| `session-concurrency-and-churn.stress.test.ts` | `vaultSession.ts`, `otp.ts`, `recoveryKey.ts` | Rapid lock/unlock churn (`250 → 2,500` cycles) with heap-growth tracking, concurrent TOTP bursts (`200 → 2,500`), BIP-39 keys (`100 → 600`) |
| `extension-psl-domain-guard.stress.test.ts` | `src-extension/src/psl.ts` | High-volume registrable-domain, multi-label TLD, exception-rule, and IDN/punycode phishing checks (`20,000 → 250,000` lookups) |

All measurements are hardware-dependent and reproducible locally via `npm run test:stress:quick`, `npm run test:stress`, and `npm run test:stress:heavy`.

---

## 🚀 Quick Start & Building

### Prerequisites
- **Node.js**: `v22.x` or newer
- **npm**: `v10.x` or newer
- **Rust**: Stable toolchain (`cargo`, `rustc` edition 2021)
- **Android SDK / NDK**: Required only for Android APK / AAB builds

### Installation

```bash
git clone https://github.com/hafgit99/kalderashield.git
cd kalderashield
npm ci
```

### Verification & Testing

```bash
# ── 1. Typecheck & Lint ────────────────────────────────────────────
npm run typecheck
npm run lint

# ── 2. Unit Tests, Coverage & Fuzzing ──────────────────────────────
npm run test:unit
npm run test:coverage
npm run test:fuzz

# ── 3. End-to-End (Playwright) ─────────────────────────────────────
npm run test:e2e:chromium   # Fast CI smoke target
npm run test:e2e            # Chromium + Firefox + WebKit

# ── 4. Mutation Testing (Stryker) ──────────────────────────────────
npm run test:mutation:security
npm run test:mutation:search
npm run test:mutation
npm run test:mutation:storage
npm run test:mutation:storage:sqlite
npm run test:mutation:importer

# ── 5. Rust Native Backend & Post-Quantum Crates ───────────────────
cargo test --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings

# ── 6. Localization & Website Quality Gates ────────────────────────
npm run i18n:audit
npm run site:check
npm run audit:doc-links

# ── 7. Isolated Stress & Scale Testing (Local, Synthetic Data) ─────
npm run test:stress:quick   # Fast profile (1,500 items, up to 16 MB)
npm run test:stress         # Standard profile (5,000 items, up to 50 MB)
npm run test:stress:heavy   # Heavy profile (10,000 items, up to 250 MB)
```

### Building Desktop, Android & Browser Extensions

```bash
# Desktop (Tauri)
npm run desktop:build
npm run desktop:release:gate

# Android (Signed Multi-ABI / Universal APKs)
npm run android:build:apk:aarch64
npm run android:build:apk
npm run android:release:gate

# Browser Extensions (decoupled version in src-extension/manifest.json)
npm run build:extension
npm run package:chrome:zip -- --skip-build
npm run package:firefox:xpi -- --skip-build
npm run register:extension

# Static Website v2 (Live — 12 languages, 109 pages)
node kalderashield-website-v2/scripts/build-v2.cjs
node kalderashield-website-v2/scripts/check-v2.cjs
node kalderashield-website-v2/scripts/check-claims.cjs

# Static Website v1 (Legacy — 12 languages, 289 pages)
npm run site:build
npm run site:check
```

---

## 📚 Documentation Index

- 🛡️ [Security Policy](SECURITY.md) · [Threat Model](docs/THREAT_MODEL.md) · [Security Review Status](docs/SECURITY_REVIEW_STATUS_2026.md) · [External Audit Scope](docs/EXTERNAL_AUDIT_SCOPE_EN.md)
- 🏗️ [Architecture Review & System Boundaries](docs/ARCHITECTURE_REVIEW.md) · [Quality Gates](docs/QUALITY_GATES.md)
- 📜 [Changelog](CHANGELOG.md) · [Release Notes](RELEASE_NOTES.md) · [Contributing](CONTRIBUTING.md)
- ✍️ [Code Signing Policy](CODE_SIGNING_POLICY.md) *(published at <https://kalderashield.com/code-signing-policy.html>)* · [Code Signing Guide](docs/CODE_SIGNING_GUIDE_2026.md) · [SignPath Application Values](docs/SIGNPATH_APPLICATION_2026.md)
- 🛠️ [KalderaShield CLI Usage Guide](CLI_USAGE.md)
- 🤖 [Android Readiness & Hardware Security](docs/ANDROID_READINESS.md)
- 🦊 [Firefox XPI Packaging & AMO Guide](FIREFOX_XPI.md) · [Official Mozilla Add-ons Store](https://addons.mozilla.org/firefox/addon/kalderashield-extension/)
- 🍏 [Safari Manifest V3 Extension Guide](SAFARI_EXTENSION.md)

---

<div align="center">

**KalderaShield** • Built for Offline-First, Post-Quantum Zero-Knowledge Security & Privacy.  
*Licensed under Apache License 2.0.*

</div>
