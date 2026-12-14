# Samsung Galaxy Store Submission Guide (2026)

This guide walks through publishing **KalderaShield** (`com.kalderashield.desktop`) on the **Samsung Galaxy Store** via the Samsung Seller Portal.

---

## 1. Prerequisites & Technical Compliance

- **Cost:** Free (`$0` registration as a Private Seller for free apps).
- **14-Day Closed Testing Gate:** **None** (unlike personal Google Play accounts, Galaxy Store reviews and publishes directly).
- **16 KB Page-Size Compliance:** Enforced by Samsung Galaxy Store for all 64-bit native `.so` libraries. Configured in `src-tauri/.cargo/config.toml` (`-Wl,-z,max-page-size=16384` for `aarch64-linux-android` and `x86_64-linux-android`) and guarded by `scripts/security-release-hardening.cjs`.
- **Target API:** `compileSdk = 36`, `targetSdk = 36` in `src-tauri/gen/android/app/build.gradle.kts`.
- **Signed Binary:** Upload the signed release APK (or `.aab`) produced **after** merging the 16 KB + API 36 configuration (e.g., `v7.1.13` from GitHub Release or a fresh local signed build via `npm run android:build:apk`).
  - Recommended upload: `app-universal-universal-release.apk` (covers all Galaxy phones/tablets) or ABI-split APKs (`arm64-v8a`, `armeabi-v7a`, `x86_64`) / `.aab`.

---

## 2. Seller Portal Account Registration

1. Visit https://seller.samsungapps.com/ and sign in with your Samsung Account.
2. Choose **Private Seller** (Individual — free apps do not require commercial seller banking verification).
3. Seller Display Name: `KalderaShield`
4. Contact Email: `admin@kalderashield.com`
5. Website: `https://kalderashield.com`

---

## 3. Ready-to-Upload Visual Assets

All assets meet Samsung Galaxy Store requirements (`<= 1 MB` PNGs, `<= 2:1` aspect ratio, `4–8` screenshots):

- **App Icon (`512×512` PNG):** `fastlane/metadata/android/en-US/images/icon.png` (also copied to `release-local/galaxy-store/store-assets/icon-512x512.png`)
- **Feature Graphic (`1024×500` PNG, optional):** `fastlane/metadata/android/en-US/images/featureGraphic.png`
- **Phone Screenshots (`1080×1920`, 9:16 ratio = 1.78:1 ≤ 2:1):**
  1. `fastlane/metadata/android/en-US/images/phoneScreenshots/1.png` — Personal Vault (Encrypted Entries)
  2. `fastlane/metadata/android/en-US/images/phoneScreenshots/2.png` — Password & Diceware Generator
  3. `fastlane/metadata/android/en-US/images/phoneScreenshots/3.png` — Local Security Audit
  4. `fastlane/metadata/android/en-US/images/phoneScreenshots/4.png` — Vault Settings & Themes
  5. `fastlane/metadata/android/en-US/images/phoneScreenshots/5.png` — Offline Vault Setup / Lock Screen

---

## 4. App Registration Form (Copy-Paste Fields)

Click **Add New App → Android → Default Language: English**.

### App Information (English)
- **App Title:** `KalderaShield`
- **Category:** `Utilities` (or `Productivity` / `Tools` depending on portal taxonomy)
- **Description:**
```text
KalderaShield is an Apache-2.0 open-source, offline-first password manager and passkey vault built for users who want complete ownership of their credentials without cloud accounts, subscriptions, ads, or telemetry.

Key Security & Cryptography:
• Local-First Encrypted Vault: Every entry is isolated with HKDF-SHA256 subkeys and encrypted locally with AES-256-GCM inside an encrypted local database.
• Strong Key Derivation: Native Argon2id (64 MiB memory cost, 3 iterations, parallelism 4) protects your master password and optional 256-bit Secret Key.
• Post-Quantum Defense-in-Depth: Hybrid NIST FIPS 203 (ML-KEM-768) and FIPS 204 (ML-DSA-65) primitives.
• Screen & Backup Hardening: Android FLAG_SECURE blocks screenshots, screen recordings, and task-switcher previews; OS cloud backup (allowBackup) is disabled.

Android Features:
• Native Android Autofill Service: Supports both fill and save flows with explicit user approval and domain/package verification.
• Biometric Unlock: Hardware-backed Android Keystore AES-GCM key wrapping for fingerprint and face unlock.
• WebAuthn / FIDO2 Passkeys: Integrated with Android 14+ Credential Manager.
• Built-in 2FA Authenticator: Offline RFC 6238 TOTP code generator with live countdown timers.
• Password & Passphrase Generator: CSPRNG character and Diceware generator with live strength analysis.
• Local Security Audit: Offline checks for weak, reused, and stale passwords.
• Offline Recovery & Sync: 24-word BIP-39 Emergency Recovery Kit, encrypted backups, and optional peer-to-peer LAN/QR sync.

Zero Cloud. Zero Trackers. 12 Languages.
Source code and verification docs: https://kalderashield.com
```

- **Search Keywords / Tags:**
  `password manager`, `offline vault`, `passkey`, `2fa authenticator`, `open source`, `argon2id`, `autofill`
- **Open Source License URL:** `https://github.com/hafgit99/kalderashield/blob/main/LICENSE`
- **Support E-mail:** `admin@kalderashield.com`
- **Support Website:** `https://kalderashield.com`
- **Privacy Policy URL:** `https://kalderashield.com/privacy.html`

### Optional Localization — Turkish (`Türkçe`)
- **App Title:** `KalderaShield`
- **Description:** Copy directly from `fastlane/metadata/android/tr-TR/full_description.txt`.

---

## 5. Country, Price, Age Rating & Export Compliance

- **Price:** `Free`
- **In-App Purchases:** `No`
- **Contains Ads:** `No`
- **Age Rating:** `All` / `0+` / `Everyone` (utility app, no violence, no gambling, no user-generated public chat)
- **Countries / Distribution:** Select All Available Countries (or exclude sanctioned territories as prompted by the portal).
- **US Export Control / Encryption Compliance:**
  - KalderaShield uses standard symmetric/asymmetric encryption (AES-256-GCM, Argon2id, HKDF-SHA256, ML-KEM-768, ML-DSA-65) and is **publicly available Apache-2.0 open-source software** (`https://github.com/hafgit99/kalderashield`), which qualifies as publicly available encryption source/object code under U.S. EAR `§ 742.15(b)` / TSU.
  - Check **Yes / Comply with Export Laws** (`Compliance with Export Laws`) in the Seller Portal so global distribution is enabled.
- **Review Note (Comments for Reviewer):**
```text
KalderaShield is an offline-first, Apache-2.0 open-source password manager. No remote account or login credentials are required to test the app: on first launch, enter any 12+ character master password, accept the Terms & Privacy Policy, and tap "Start Secure Vault" to create a local test vault. Source code: https://github.com/hafgit99/kalderashield
```
