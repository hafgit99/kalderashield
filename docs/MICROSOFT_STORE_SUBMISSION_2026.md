# Microsoft Store (MSIX) Submission Guide — KalderaShield

> **Status: LIVE & Microsoft-Signed (Certified 2026-12-15)**  
> **Official Microsoft Store URL:** <https://apps.microsoft.com/detail/9P5HS0KS6JXH>  
> **Store ID:** `9P5HS0KS6JXH` · **Package Identity:** `KalderaShield.KalderaShield`

This guide documents the end-to-end Microsoft Store submission flow for **KalderaShield** (Windows 10/11 x64 MSIX). Microsoft signs MSIX packages submitted through Partner Center for free and distributes automatic updates natively via the Microsoft Store.

---

## 1. Free Individual Developer Enrollment (Partner Center)

1. Go to <https://partner.microsoft.com/dashboard> and sign in with your Microsoft account.
2. Open **Programs** / **Apps and games (Windows & Xbox)** and enroll as an **Individual developer** (zero registration fee; requires government ID + selfie verification).
3. In **Apps and games**, click **New product → MSIX or PWA app** and reserve the app name **`KalderaShield`**.
4. Open **Product management → Product Identity** and copy the three exact values assigned by Microsoft:
   - `Package/Identity/Name`
   - `Package/Identity/Publisher` (`CN=...`)
   - `Package/Properties/PublisherDisplayName`

---

## 2. Configure Identity & Build the Store `.msix`

1. Paste those three values into `packaging/msix/msix.config.json`.
2. Build the Windows release executable and pack the `.msix`:

```powershell
npx tauri build --no-bundle
npm run package:msix
```

*(Alternatively pass an existing compiled binary: `node scripts/package-msix.cjs --exe "C:\path\to\kalderashield.exe"`.)*

Output: `release-local/msix/KalderaShield-<version>-x64-store.msix`.

### Local Sideload Smoke Test (Before Uploading)

```powershell
node scripts/package-msix.cjs --sideload-test --exe "C:\path\to\kalderashield.exe"
# In elevated PowerShell:
Add-AppxPackage -Path ".\release-local\msix\KalderaShield-<version>-x64-sideload-test.msix" -AllowUnsigned
```

Verify:
1. App launches cleanly from Start Menu (`KalderaShield`).
2. `Settings → Updates` does **not** offer external `.exe` downloads (`is_store_managed_install` returns `true`).
3. Browser extensions (Chrome Web Store `oaeaklikcpdikgdeopmfibjljpdhjbfk` and Firefox AMO `kalderashield@hafgit99.com`) connect automatically via `%LOCALAPPDATA%\Microsoft\WindowsApps\kalderashield.exe` and `%USERPROFILE%\.kalderashield\native-host\`.

---

## 3. Partner Center Submission Fields (Copy-Paste)

- **Category:** `Productivity` (Subcategory: `Security` if available)
- **Privacy Policy URL:** `https://kalderashield.com/privacy.html`
- **Website URL:** `https://kalderashield.com`
- **Support Contact Info:** `admin@kalderashield.com`
- **Support URL:** `https://kalderashield.com/sss/`
- **License Terms URL:** `https://kalderashield.com/terms.html`
- **Pricing:** Free (`$0`)

### Short Description (English)

```text
Local-first, zero-knowledge, post-quantum ready open-source password manager and passkey vault. No cloud accounts, no subscriptions, zero telemetry.
```

### Full Description (English)

```text
KalderaShield is an Apache-2.0 open-source, offline-first password manager and passkey vault built for users who want full ownership of their credentials without cloud servers, accounts, or tracking.

Key Capabilities:
• Local-First Encrypted Vault: Every entry is isolated with HKDF-SHA256 subkeys and encrypted locally with AES-256-GCM inside an OPFS SQLite database. Key derivation uses native Argon2id (RFC 9106, 64 MiB).
• Post-Quantum Defense: Hybrid TLS 1.3 (NIST FIPS 203 ML-KEM-768) for optional network features and NIST FIPS 204 ML-DSA-65 release verification.
• Browser Extensions: Pairs locally via Native Messaging with our official Chrome Web Store (Chrome, Brave, Edge) and Mozilla Add-ons (Firefox) extensions featuring Public Suffix List (eTLD+1) anti-phishing protection.
• Built-in 2FA & Passkeys: RFC 6238 TOTP authenticator, WebAuthn/FIDO2 passkeys, and 24-word BIP-39 offline Emergency Recovery Kit.
• Zero Telemetry & Zero Cloud Lock-in: Works 100% offline by default. Optional encrypted backup (.ksbackup), LAN/QR transfer, or user-configured WebDAV/S3 sync.
```

### Encryption / Export Compliance Declaration

- **Does your product use, access, call, or otherwise incorporate encryption?** → **Yes**
- **Reason / Exemption:** Open-source publicly available cryptographic software (Apache License 2.0, source code publicly available at `https://github.com/hafgit99/kalderashield`, exempt under EAR § 742.15(b) / publicly available encryption source code — standard password vault using AES-256-GCM, Argon2id, HKDF-SHA256, ML-KEM-768, ML-DSA-65).

### Notes for Certification Reviewers

```text
KalderaShield is an open-source (Apache-2.0) local-first offline password manager. No test account or login credentials are required: on first launch, simply create any local master password to initialize an offline encrypted vault on the device.

Regarding `runFullTrust` and `windows.appExecutionAlias`:
1. KalderaShield is a Win32/Tauri desktop password manager that uses Windows DPAPI / Credential Manager for local secret protection and `SetWindowDisplayAffinity` to prevent screen capture of sensitive vault screens.
2. The `kalderashield.exe` AppExecutionAlias allows our official Chrome Web Store and Mozilla Add-ons (AMO) browser extensions to connect locally over Native Messaging stdio without storing any passwords inside the browser.
3. External self-updating is automatically disabled when installed via Microsoft Store (`is_store_managed_install` detects the MSIX package and disables the Tauri updater plugin so updates are managed exclusively by Microsoft Store).
```
