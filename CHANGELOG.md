 Changelog

All notable KalderaShield changes are tracked here. The project follows a security-first release style: release notes summarize user-facing changes, while this changelog also records release-gate and validation work.

## 7.2.6.0 - Android WebView 111+ Compatibility Gate, ES5 Boot Guard & Search Performance

### Added

- **Native Android System WebView 111+ compatibility gate (`WebViewCompatibility.kt`, `MainActivity.kt`).** Checks the active WebView major version via `WebViewCompat.getCurrentWebViewPackage` on startup while keeping `minSdk = 24`. On unsupported legacy WebViews (e.g., stock Android 9 WebView 66), immediately halts WebView loading/JS timers to stop CPU spin and renders a localized native EN/TR notice with an **Open WebView Settings** shortcut. Includes `WebViewCompatibilityTest.kt` unit tests.
- **Strict ES5, CSP-compliant boot watchdog (`public/boot-guard.js`, `index.html`, `src/main.tsx`).** Catches module syntax errors, load failures, or 20-second boot hangs even on legacy WebViews without inline styles or `innerHTML`, halts splash animations, and shows a clear EN/TR recovery screen.

### Changed & Improved

- **Reduced splash screen CPU usage (`public/splash.css`).** Replaced continuous `box-shadow` blur repaints with compositor-only opacity animation, added `prefers-reduced-motion` support, and added `.splash-failed` styles to stop animations completely on error.
- **~68× faster fuzzy vault search & isolated stress test suite (`src/lib/fuzzySearch.ts`, `useVaultQueries.ts`, `tests/stress/`).** Verified across 1,500–10,000 vault items and 250 MB encrypted attachments.
- **Fastlane metadata.** Added Chromium 111+ WebView requirement note to `en-US` and `tr-TR` `full_description.txt`, added `7002006.txt` changelogs, and trimmed `en-US/changelogs/7002000.txt` below the 500-character limit.

## 7.2.5.0 - Android Back Handler Fix

### Fixed

- **Android Back button no-op outside the item form (`UnlockedApp`, `useVaultMobileView.test`).** Changed `hasConfirmConfig` from `Boolean(confirmConfig)` (always `true`, because `useConfirmModal` initializes to `{ isOpen: false, ... }`) to `confirmConfig.isOpen` so Back now closes the side drawer, returns from Settings to Vault, leaves Dashboard/item detail, and backgrounds the app from the root list.
- **Aligned Android WebView Safe Browsing setting (`MainActivity.kt`).** Set `safeBrowsingEnabled = false` in `hardenWebView` to match `AndroidManifest.xml`'s `android.webkit.WebView.EnableSafeBrowsing=false`.

## 7.2.4.0 - Mobile Scroll Fix, Android Back Fix & WebView Hardening

### Fixed

- **Mobile Vault/Dashboard scroll trap after Save and returning from Settings (`UnlockedApp`, `MainContent`, `VaultWorkspace`, `OnboardingTour`).** Moved the Quick Start guide and vault workspace into a unified mobile scroll container so tall onboarding cards no longer crush the vault list to zero height on compact phones, and tightened Quick Start to a compact 2×2 grid on mobile.
- **Android Back button no-op after saving an entry (`useVaultMobileView`, `UnlockedApp`).** Extracted `resolveAndroidBackAction` and checked `activeTab !== 'vault'` and `mobileActiveView === 'detail'` instead of `selectedItem !== null`, preventing Back from trapping when Save selects the new item on the mobile list view.

### Security & Hardening

- **Android WebView hardening (`MainActivity.kt`, `AndroidManifest.xml`).** Enabled `android.webkit.WebView.MetricsOptOut`, disabled `android.webkit.WebView.EnableSafeBrowsing` telemetry, and set `window.decorView.importantForAutofill = IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS` on API 26+.

### Release metadata

- Aligned Fastlane `full_description.txt` (`en-US` and `tr-TR`) with the opt-in Android update check (off by default, preserving 100% reproducible F-Droid builds).
- Shortened `tr-TR/changelogs/7002003.txt` under F-Droid's 500-character limit and added `7002004.txt` changelogs (`en-US` and `tr-TR`).

## 7.2.3.0 - F-Droid Review Follow-Up

### Changed

- **Android update check is opt-in and off by default** (`useAndroidUpdatePreference`, `SettingsUpdateCard`). The F-Droid build sets `KALDERASHIELD_DISABLE_UPDATE_CHECK=1`, which removes the UI path and makes the Rust `fetch_android_update_manifest` command refuse to make a request.
- **Setup no longer requires a terms consent tick.** The Terms of Service and Privacy Policy remain readable from the setup screen and from Settings.
- **Language follows the system on first launch** and falls back to English when the system language is not supported.
- **Privacy text and store description now list the optional network features** (update check, WebDAV/Nextcloud/S3 sync, HIBP breach check, LAN/QR sync, desktop extension bridge).

### Fixed

- **Frozen item form and vault list on older Android WebViews**: `vh` fallbacks for `dvh` sizing, and a counted body-scroll lock shared by nested modals.
- **Back button and Recents**: `LauncherActivity` no longer sets `excludeFromRecents`; Back first closes the open form/modal or leaves a detail view.
- **The browser-extension TCP bridge is no longer started on Android.**
- **WebView form/password saving is disabled** so the system autofill service is not offered the vault's own fields.

### Release metadata

- Changelogs renamed/added to match Tauri versionCodes (`7002000`, `7002002`, `7002003`).

## 7.2.2.0 - Reproducible Android Builds & F-Droid Auto-Update Metadata

### Added

- **Reproducible Android Release Builds (`.github/workflows/release-desktop.yml`).** Configured deterministic `RUSTFLAGS` (`--remap-path-prefix` for workspace, Cargo, Rustup, and NDK paths + `-C debuginfo=0`), `CFLAGS`/`CXXFLAGS` (`-ffile-prefix-map`), `CARGO_INCREMENTAL=0`, and `SOURCE_DATE_EPOCH` in the Android release pipeline so GitHub Release APKs match F-Droid source builds bit-for-bit across all 4 ABIs (`arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64`).
- **Tracked Android version metadata (`src-tauri/gen/android/app/tauri.properties`).** Un-ignored and committed `tauri.properties` (`versionName=7.2.2`, `versionCode=7002002`) so F-Droid `UpdateCheckMode: Tags` and `AutoUpdateMode: Version` automatically detect new releases.

## 7.2.1.0 - Desktop Interface Scale (90%–125%), Wider Vault Column, Partial Secure Note Selection & Source-Only Android Build

### Added

- **Desktop Interface Scale (`90% / 100% / 110% / 125%`) & keyboard zoom shortcuts (`ThemeContext`, `SettingsThemeCard`, `index.css`).** Added a desktop-only (`>= 1024px`) **Interface Scale** selector under *Settings → General → Appearance & Theme* plus `Ctrl +` / `Ctrl -` / `Ctrl 0` shortcuts persisted in `localStorage` (`KalderaShield-ui-scale`) with strict CSP-compliant `html[data-ui-scale]` CSS rules (zero inline styles, mobile `< 1024px` unaffected, 100% 12-locale parity across `1,336/1,336` keys).
- **Pinned Rust toolchain (`rust-toolchain.toml`).** Documented exact Rust toolchain (`1.91.1`) at repository root for reproducible desktop and F-Droid source builds.

### Fixed

- **Partial mouse text selection in Secure Note details (`SecureNoteDetail`, `VaultItemSideInfo`).** Replaced `select-all` with `select-text cursor-text` on Secure Note content so users can highlight and copy individual words or lines directly without opening Edit mode (while keeping the dedicated "Copy Text" button for full-note copy).
- **Wider desktop Personal Vault column & compact hover polish (`VaultWorkspace`, `VaultListItem`, `SidebarNavigation`).** Widened the desktop vault list column (`356px` / `392px` / `420px`) for better card readability, cleanly overlaid compact-mode hover quick-copy buttons over the strength badge, and kept the `Ctrl L` lock shortcut badge single-line at `125%` scale.
- **Zero prebuilt web WASM blobs in Android APKs (`vite.config.ts`).** Excluded web-only `wa-sqlite` and `argon2-browser` WASM fallbacks when `TAURI_ENV_PLATFORM === 'android'` (Android uses native Rust Argon2id and native app-private disk storage), reducing APK size by ~1.86 MB and ensuring 100% source-only F-Droid compliance (`2,631` unit tests across `280` files + `124` Rust tests).

## 7.2.0.0 - Caldera Forge & Obsidian Emerald Dual-Theme Bento UI Redesign, Mobile Studio & Extension 2FA Autofill Overhaul

### Added

- **Caldera Forge (default) + Obsidian Emerald dual-theme Bento Glass UI across Desktop, Mobile, Web, and Browser Extension.** Introduced a cohesive dark/light design system with 1-click palette switching (`Caldera` / `Emerald`) right in the Dashboard header and Extension popup, preserving strict CSP compliance (`zero unsafe-inline` / zero JSX `style={}`).
- **Redesigned 2-column Tabbed Settings Studio (`SettingsPanel`).** Replaced the long single-column scroll with 7 dedicated tabs (`General`, `Security`, `Passkey Management`, `Recovery & Access`, `Backup & Export`, `Cloud Sync (E2EE)`, `Danger Zone`) plus an `All` view, cleanly localized across all 12 supported languages (`1,330/1,330` keys, 100% parity).
- **Dashboard Live 2FA Authenticator & Bento Overview.** Added live TOTP cards with circular countdown rings directly on the Dashboard, upgraded the Security Audit workspace (`SecurityAudit`), Password Generator (`PasswordGenerator`), Trash workspace (`TrashWorkspace`), Donation panel (`DonationPanel`), and all 5 item category forms/details (`Login`, `Card`, `Passkey`, `Identity`, `Secure Note`).
- **Redesigned Browser Extension Popup & In-Page Autofill Popover (`src-extension/`).** Upgraded Chrome, Firefox, Edge, and Safari popups plus the webpage inline password dropdown and inline password generator to Caldera Forge with crisp SVG icons and zero-overflow layouts.

### Fixed

- **Extension 2FA / TOTP Autofill accuracy (`src-extension/totpAutofill.ts`).** Prevented 2FA codes from ever being typed into focused login/email/password/search/CVV/postal inputs; added automatic whitespace stripping (`482 910` -> `482910`), split 4-8 box OTP support, hidden decoy skipping, Turkish label heuristics, and open Shadow DOM traversal (`52/52` extension tests).
- **Mobile ergonomics (`390×844` Android/WebView).** Compacted onboarding lock screen so the primary CTA fits above the fold, converted the mobile vault category filter to a symmetrical 3×2 Bento grid, widened mobile TopBar search, added bottom FAB clearance (`pb-24`), and eliminated label truncation on Security Audit and Crypto Shield cards.

## 7.1.14.0 - Long-Title Overflow Fixes, Extension Title Sanitizer, Verified Gradle 8.14.3 Wrapper & Microsoft Store Launch

### Fixed

- **Prevented long entry titles and URLs from pushing or hiding header action buttons (`VaultItemDetailHeader`, `VaultWorkspace`, `VaultItemDetailPanel`, `TrashItemCard`, `ShareModal`, `VaultItemAttachmentCard`).** Enforced `flex-1 min-w-0` + `overflow-x-hidden` on identity/detail containers and `shrink-0` on action toolbars across Desktop (Windows/Linux/macOS), Android APK/AAB, and Web so Favorite, Edit, Secure Share (QR), Copy JSON, Delete, and modal close controls always remain visible and clickable (`2,619` unit tests across `278` files + `124` Rust tests).
- **Browser extension auto-saved title sanitizer (`src-extension/titleSanitizer.ts`, `src-extension/content.ts`).** Normalized whitespace, stripped leading unread counters (such as `(12) ` or `[99+] `), fell back cleanly to hostname without `www.`, and capped auto-captured webpage titles at 64 characters on word boundaries before saving new credentials.
- **Settings hook timer cleanup on unmount (`useSettingsPassword`, `useSettingsEmergencyKit`, `useSettingsExtensionToken`).** Tracked and cleared status-banner reset timers on unmount to avoid post-unmount React state updates.
- **Hybrid PQ TLS 1.3 `rustls 0.23.49` compatibility (`src-tauri/src/pq_tls.rs`).** Ordered classical `X25519` first so `PostQuantumAndClassical` reuses the zero-cost `X25519MLKEM768` hybrid component cleanly.

### Security & Distribution

- **Verified Android Gradle 8.14.3 wrapper (`src-tauri/gen/android/gradle/wrapper/`).** Upgraded `gradle-wrapper.jar` to official Gradle 8.14.3 and pinned `distributionSha256Sum` (`bd71102213493060956ec229d946beee57158dbd89d0e62b91bca0fa2c5f3531`) for supply-chain integrity and clean F-Droid verification.
- **Official Microsoft Store release (`9P5HS0KS6JXH`).** Published Microsoft-signed Windows 10/11 MSIX (`https://apps.microsoft.com/detail/9P5HS0KS6JXH`) and added Store badges across `kalderashield.com` (12 locales) and `README.md`.

## 7.1.13.0 - Android 16 KB Alignment, API 36 Target, Signed AAB Pipeline, F-Droid Clean Builds & Windows MSIX Support

### Added

- **Android 16 KB memory page-size alignment & API 36 target (`src-tauri/.cargo/config.toml`, `src-tauri/gen/android/app/build.gradle.kts`).** Linked 64-bit Android native shared libraries (`aarch64-linux-android`, `x86_64-linux-android`) with `-Wl,-z,max-page-size=16384`, upgraded `targetSdk` to `36`, guarded `splits.abi` for Android App Bundle compatibility, and added signed `.aab` builds plus automated post-build 16 KB & clean signing block verification (`scripts/verify-android-artifact-compliance.cjs`) to `.github/workflows/release-desktop.yml`.
- **Clean F-Droid / FOSS APK signing blocks & Fastlane Android metadata (`fastlane/metadata/android/`).** Disabled Google Play's encrypted `DEPENDENCY_INFO_BLOCK` (`dependenciesInfo { includeInApk = false; includeInBundle = false }`), added EN/TR Fastlane listings, `1080×1920` (9:16) mobile screenshots, and `npm run android:fastlane:verify`.
- **Windows Microsoft Store (MSIX) runtime & packaging support (`packaging/msix/`, `scripts/package-msix.cjs`).** Added MSIX package detection (`is_store_managed_install`), `AppExecutionAlias` Native Messaging host resolution for Store-packaged browsers, and Store Policy 10.2.7 updater guard (`2,613` unit tests across `277` files + `124` Rust tests).

### Security

- **Dependency vulnerability remediation & Scorecard hardening.** Resolved 19 npm OSV advisories (`0` npm vulnerabilities) and upgraded `rustix` `1.1.4 -> 1.1.6` (`RUSTSEC-2026-0486`), plus enforced top-level `permissions: contents: read` on reusable desktop workflows.

## 7.1.12.0 - Official Chrome Web Store & Firefox AMO Launch, Automatic Native Host Registration & Extension Language Sync

### Added

- **Automatic desktop Native Messaging Host registration (`src-tauri/src/native_host_register.rs`).** On desktop startup, KalderaShield now automatically writes and registers `com.kalderashield.desktop.json` using the running executable path (`std::env::current_exe()`) across Windows Registry (Chrome, Edge, Brave, Chromium, Firefox), Linux, and macOS — allowing official Chrome Web Store (`oaeaklikcpdikgdeopmfibjljpdhjbfk`) and Mozilla Add-ons (`kalderashield@hafgit99.com`) users to connect out of the box with zero manual setup (`2,612` unit tests across `277` files + `123` Rust tests).
- **Official Chrome Web Store & Firefox Add-ons (AMO) listings published.** Published `KalderaShield 7.1.12.0` on both the Chrome Web Store and Mozilla Add-ons (AMO) with one-click installation and automatic browser updates, and updated `kalderashield.com` (all 12 locales) and `README.md` with direct store links.
- **Deterministic Chrome/Edge sideload ZIP extension ID.** Embedded the official Chrome Web Store RSA-2048 public key (`key`) into GitHub Release sideload ZIPs (`scripts/chrome-zip.cjs`) so manual unpacked installs resolve to `oaeaklikcpdikgdeopmfibjljpdhjbfk` consistently across machines, while `--store` omits `key` for store uploads.

### Fixed

- **Extension popup-to-content live language sync.** Persisted extension locale selections via `chrome.storage.local` so in-page autofill dropdowns, phishing banners, and inline generators update immediately across all 12 languages instead of falling back to Turkish.
- **Windows `windows-sys 0.101.0` build compatibility.** Added the `Win32_Graphics_Gdi` feature flag in `src-tauri/Cargo.toml` required for `WNDCLASSW` / `RegisterClassW`.

## 7.1.11.0 - Post-Quantum Security Visibility (App UI & Website) and Rust Security Dependency Update

### Added

- **In-app Post-Quantum Security (PQC) status panel & Dashboard badge across all 12 locales.** Added `SettingsPostQuantumCard` under Settings → Security (`NIST FIPS 203 / 204`) surfacing all four cryptographic protection layers transparently — Vault & 256-bit `A4` Account Secret Key (`AES-256-GCM` + `Argon2id`), Hybrid PQ TLS 1.3 (`X25519MLKEM768`, RFC 10024), fail-closed `ML-DSA-65` + `Ed25519` update signatures, and the W3C WebAuthn passkey scope note — and surfaced the `ML-KEM-768 · ML-DSA-65 · A4-256` badge in `CryptoShieldPanel` (`2,603` unit tests across `277` files + `116` Rust tests).
- **12-locale website Post-Quantum Cryptography documentation.** Updated the `kalderashield.com` hero trust bar, 2×2 Security Architecture showcase, Comparison Matrix, Security Overview (`/guvenlik/`), and Verification Guide (`/guvenlik/dogrulama/`) across all 12 languages with accurate `ML-KEM-768`, `ML-DSA-65`, and `256-bit A4` technical details.

### Security

- **Upgraded `serde_json` from `1.0.154` to `1.0.157`** in `src-tauri/Cargo.lock` and `src-tauri/pq-sig/Cargo.lock` to resolve `RUSTSEC-2026-0649` (unvalidated `RawValue` deserialization from `Map`) and `RUSTSEC-2026-0650` (nesting-depth stack overflow via `$serde_json::private::RawValue`).

## 7.1.10.0 - Unified Calm Graphite Browser Extension & In-Page Autofill UI Redesign

### Improved & Fixed

- **Zero-overflow browser extension popup header & 2-column quick-control bar.** Separated the `Passkey` and `Auto-Submit` toggles out of the top brand bar into a balanced 2-column mini-switch grid (`controls-bar`), replaced the generic letter badge with the real KalderaShield shield emblem (`icons/icon48.png`), and added a live active-domain status indicator so the popup renders with `0 px` horizontal overflow across all 12 supported locales (including RTL Arabic) in both Dark and Light themes.
- **Unified eye-friendly Calm Graphite & Slate-Indigo theme across popup and in-page autofill.** Replaced harsh green/cyan gradients and OS emojis with a cohesive neutral matte-graphite palette and crisp inline SVG icons across `src-extension/popup.html`, `src-extension/styles.css`, `src-extension/popup.ts`, and `src-extension/content.ts` — covering the inline input shield button, autofill dropdown, clickable locked-vault row (opens the desktop app directly), monogram account cards, inline password generator panel, and save/update banners.
- **Extension popup DOM hygiene & regression tests.** Eliminated `innerHTML` and inline `style` attributes in `src-extension/popup.html` and `src-extension/popup.ts` in favor of safe `createElementNS` SVG helpers and semantic CSS classes, backed by `src-extension/popup.ui.test.ts` (2,601 unit tests across 276 files + 116 Rust tests).

## 7.1.9.0 - Post-Quantum Security Hardening (Hybrid ML-KEM-768 TLS, 256-bit A4 Secret Key & FIPS 204 ML-DSA-65 Release Signing)

### Added

- **Hybrid Post-Quantum TLS 1.3 (`X25519MLKEM768` & `secp256r1MLKEM768`, RFC 10024 / NIST FIPS 203).** Added pure-Rust `src-tauri/src/pq_tls.rs` combining `ml-kem 0.3.4` (`ZeroizeOnDrop`) with `ring` ECDHE and wired it into `sync_http`, `hibp`, `android_update`, and Tauri's process-wide default `CryptoProvider` (`tauri-plugin-updater`), with 1-RTT classical `X25519` fallback via `hybrid_component()` for legacy servers.
- **256-bit Post-Quantum Account Secret Key (`A4-`) with full legacy `A3-` compatibility.** Upgraded `generateAccountSecretKey()` in `src/lib/secretKey.ts` from 160-bit (`A3-`, 8×4 Base32) to 256-bit (`A4-`, 13×4 Base32) for a full 128-bit Grover security margin, wiping raw entropy buffers after encoding, while keeping `A3-` keys fully supported for existing vaults and Emergency Kit exports across all 12 locales.
- **Hybrid Post-Quantum Release & Update Signing (`ML-DSA-65`, NIST FIPS 204).** Added standalone pure-Rust `kalderashield-pq-sig` crate/CLI (`ml-dsa 0.1.2`), pinned the release `ML-DSA-65` verifying key in `src-tauri/pq-release-pubkey.txt`, wired mandatory fail-closed `.pqsig` verification alongside classical `Ed25519` Minisign / Cosign checks in both desktop (`updater.ts` + `pq_sig.rs`) and Android (`android_update.rs`), and integrated automated `.pqsig` signing and verification into `.github/workflows/release-desktop.yml` and the `Y-19` release signing gate (2,598 unit tests across 275 files + 116 Rust tests).

## 7.1.8.0 - Desktop Clipboard Focus-Loss Preservation Fix

### Fixed

- **Preserved copied passwords, usernames, and 2FA codes on window blur and item/tab switching.** Separated visual badge clearing (`clearCopiedIndicator`) from destructive clipboard wiping (`clearCopiedField`) in `useClipboardFeedback`, updated `UnlockedApp` so switching focus to another window (`blur`/`hidden`) or selecting another vault card hides on-screen reveals without wiping the OS clipboard prematurely before the user can paste (`Ctrl+V`), and prevented `PasswordGenerator` from wiping delegated clipboard entries on tab unmount. Unchanged secrets remain protected and automatically wiped after the 30-second timer, on vault lock (`Ctrl+L`, auto-lock, `Win+L`, sleep, screen capture), or on application exit via native `clear_clipboard_if_unchanged_protected` (2,598 unit tests across 275 files + 103 Rust tests).

## 7.1.7.0 - Core Password Manager Hardening, Browser Extension 2FA/Card Autofill, Expanded Importers & Global Command Palette

### Added

- **Browser extension on-demand 2FA, HTTPS-gated card autofill & multi-URL matching.** Extended `src-tauri/src/native_messaging.rs` with pure-Rust RFC 6238 TOTP generation (`totp_secret` marked `#[serde(skip_serializing)]` so raw TOTP secrets never leave desktop Rust memory), on-demand `get_totp_code` and `get_card_details` IPC actions, multi-URL matching (`additionalUrls`), and background-managed 30s `clear_clipboard` wiping across Chrome/Edge, Firefox, and Safari WebExtension builds.
- **Expanded vault schema & item details.** Added multiple matching URLs (`additionalUrls` including `androidapp://` package URIs for Android Autofill), user-defined custom fields (`text`, masked `hidden`, `url`), copyable 2FA recovery codes (`totpRecoveryCodes`), multi-attachment display (`VaultItemAttachmentCard`), next-TOTP code preview (`→ ...`) during the final 5 seconds in `LoginDetail`, and native `BarcodeDetector` QR image scanning + `otpauth-migration://` pasting in `VaultFormLoginFields`.
- **Universal importer upgrades & Google Authenticator protobuf migration.** Added a zero-dependency TypeScript Google Authenticator `otpauth-migration://` protobuf decoder (`src/lib/otpMigration.ts`), KeePass 2.x XML (single-pass XML entity decoding), Proton Pass JSON & CSV, Apple Passwords/Safari CSV, Firefox CSV, and Bitwarden JSON `additionalUrls`/`customFields`/`passwordHistory` preservation, with `.xml` enabled in both WebView and native Windows import file pickers.
- **Advanced Password Generator & Global `Ctrl+K` Command Palette.** Added ambiguous character exclusion (`O/0/I/l/1/|`), custom symbol set input, RAM-only session-scoped Generated Password History (wiped on vault lock, cap 20), raised per-item password history from 3 to 20 entries, and introduced the global keyboard-driven `Ctrl+K` / `Cmd+K` `CommandPalette` with inline Username/Password/live-2FA copy actions and quick navigation commands across all 12 locales.

### Fixed & Hardened

- **Native Windows protected clipboard clear & OS session lock/sleep protection.** Added SHA-256-hashed `clear_clipboard_if_unchanged_protected` (wiping unchanged secrets even when the WebView is unfocused, minimized, or locked), automatic clipboard clearing on `RunEvent::ExitRequested`, and a zero-dependency Windows `WTSRegisterSessionNotification` (`WTS_SESSION_LOCK`) + `WM_POWERBROADCAST` (`PBT_APMSUSPEND`) monitor that immediately wipes clipboard + extension caches and locks the vault.
- **Desktop share links & extension localization fix.** Fixed `generateShareUrl` on `tauri.localhost` / `file:` origins to use `https://kalderashield.com/share/`, allowed `decryptShareUrl` to accept full share URLs alongside `#share=...` hashes, replaced hardcoded dark classes in share/attachment modals with Light/Dark semantic tokens, and fixed the raw `copied.feedback` toast key in `src-extension/popup.ts` (2,596 unit tests across 275 files + 103 Rust tests).

## 7.1.6.0 - Streamlined Dashboard UX, Faster Tab Navigation & Incremental HIBP Session Cache

### Added

- **Session-scoped HIBP scan cache & incremental breach checking.** Added RAM-only session scan snapshot caching (`getCachedHibpSessionScan` / `setCachedHibpSessionScan`) and SHA-1 digest result caching (`useSessionCache`, 1-hour TTL, wiped automatically on vault lock via `registerOnCloseSession`), raised `MAX_CACHE_SIZE` from `100` to `1,000` prefix buckets, and added localized `"unique"` progress labels and tooltips across all 12 locales so revisiting Security Audit displays cached results immediately with zero network requests and editing one password re-checks only that changed password.
- **Interactive Dashboard categories, score shortcuts & real recent sorting.** Made `DashboardCategoryStats` keyboard-accessible buttons (adding Passkey and Identity counts alongside Logins, Payment Cards, and Secure Notes), wired `DashboardSecurityScoreCard` and `KalderaShieldGuardReport` risk strips directly to Security Audit, and updated `RecentVaultPanel` to sort by true `updatedAt` timestamps in a 2-column quick-access grid.

### Improved & Fixed

- **Single-screen Dashboard calm UX, instant tab switching & Light Mode token parity.** Compacted `CryptoShieldPanel` into a single-row status bar on the Dashboard (expanding automatically on real Argon2id KDF memory degradation), hid duplicate desktop lock actions in `DashboardHeader`, removed `AnimatePresence mode="wait"` tab-switch delay in `MainContent`, removed pulsing icon noise, and replaced remaining hardcoded dark hex classes in `RecentVaultItem`, `VaultWorkspace`, `VaultItemDetailPanel`, `DashboardHeader`, `CryptoShieldPanel`, and `SidebarNavigation` with Light/Dark semantic tokens (2,572 unit tests across 270 files).

## 7.1.5.0 - Password Recovery Hardening & Security Audit Redesign

### Added

- **Security Audit Light/Dark redesign, category filter bar & reused-password clustering.** Replaced hardcoded dark surfaces across `SecurityAudit`, `DashboardSecurityScoreCard`, and `VaultItemSecurityAssessment` with semantic Light/Dark theme tokens, added an accessible `role="tablist"` category filter bar (`All`, `Breached`, `Weak`, `Reused`, `Missing 2FA`, `Old`, `HTTP`) and clickable Weak/Reused KPI cards, moved breached HIBP findings to the top of the action list, grouped reused credentials into password-hiding shared clusters (`Group #1 · N accounts`), added weak-password length/score badges, and converted all audit rows to keyboard-accessible `<button>` controls across all 12 locales.
- **Emergency Kit PDF export in Settings & desktop passkey recovery continuity.** Added a dedicated printable Emergency Kit PDF button (`Save PDF`) in Settings with proper text wrapping and wired desktop `changeMasterPasswordWithHash` to re-wrap vault-backed WebAuthn passkey private keys (`reWrapPasskeysInVaultItems`).

### Fixed & Hardened

- **Locked-screen BIP-39 / Shamir recovery flow (`recoverAndChangeMasterPassword`).** Fixed the locked-screen password recovery flow so resetting the master password from a recovered vault key opens a verified session, re-wraps passkeys, clears stale password hints, and preserves `changeMasterPassword` fail-closed session enforcement; added numbered recovery word parsing, OS keychain cleanup on `resetSystem`, and dangerous password-hint blocking.
- **Unified Security Audit scoring, HIBP breach penalty & hardened helpers.** Consolidated audit thresholds (`85` excellent / `50` critical) in `src/lib/security.ts`, penalized and capped vault scores (`≤ 74`) whenever HIBP breached passwords are detected, excluded reused/breached credentials from `secureCount`, replaced plain-object password frequency maps with `Map` to prevent prototype-key collisions, hardened `isUnsecureHttpUrl` via `new URL()` (catching spoofed hosts like `http://localhost.evil.com` while exempting loopback/RFC 1918 LAN/mDNS), expanded 2FA domain coverage to 50 services with Passkey exemption, used `passwordHistory[].changedAt` for password age, cleared audit history on `resetSystem`, and expanded the verified suite to 2,566 unit tests across 270 files.

## 7.1.4.0 - Desktop Release Gate & Rust Formatting Alignment

### Fixed

- **Desktop CI release gate (`cargo fmt --check`) alignment.** Applied `rustfmt` to `src-tauri/src/lib.rs` and `src-tauri/src/sync_http.rs` so Linux and Windows desktop release workflows pass `npm run rust:fmt:check` cleanly and publish the full v7.1.3+ encrypted backup/import and Rust E2EE cloud sync hardening release across all platforms.

## 7.1.3.0 - Hardened Encrypted Backup/Import & Rust E2EE Cloud Sync Bridge

### Added

- **Air-gap-safe Rust E2EE Cloud Sync HTTP IPC bridge (`sync_http_request`).** Routed desktop and Android WebDAV/S3 sync requests through Rust (`src-tauri/src/sync_http.rs`, `src/lib/sync/syncTransport.ts`) using `reqwest` + `rustls` + `webpki-roots` while keeping Tauri's strict `connect-src 'self' ipc: http://ipc.localhost` WebView CSP intact, with disabled redirects (`Policy::none()`), a 30 s timeout, a 32 MiB body cap, strict method/header allowlists, and HTTPS enforcement (exempting loopback and RFC 1918 LAN endpoints).
- **Portable Passkey, folder, and tag continuity across encrypted backups and E2EE cloud sync.** Software WebAuthn passkeys are unwrapped to portable JWK inside the encrypted envelope (`exportPasskeysForEncryptedBackup`) and re-wrapped under the target vault's key on import/sync (`importPasskeysFromEncryptedBackup`), while folders, tags, `passkeyProviderKind`, and `passwordHistory` are preserved end-to-end (`kalderashield-sync-v2` and encrypted backups).

### Fixed & Hardened

- **Cloud Sync ETag `If-Match` lockout, conflict preservation & clock-skew protection.** Fixed `syncEngine.ts` to send the actual `vault` object ETag (`getVaultETag()`) rather than the `metadata.json` ETag on `If-Match` uploads, included generated `conflictCopies` in `mergedItems` so overwritten near-simultaneous edits are preserved locally and remotely, added checksum-based cross-device download detection against clock skew, and bounded `metadata.json` reads (1 MiB) and remote item validation (50,000 items max).
- **S3 SigV4 normalization, RFC 3986 encoding & config AAD/rotation.** Normalized S3 SigV4 extra header keys to lowercase, prevented `%20` double-encoding in canonical URIs, zeroized `signingKey` and sync config keys in `finally`, bound KDF parameters with `aadVersion: 1` canonical AAD, added automatic `rotateSyncConfigPassword` during `changeMasterPassword`, cleared sync generation/checksum state on disable, and localized all sync validation messages across all 12 locales.
- **Encrypted backup export/import hardening.** Added atomic Rust backup export and raw-byte non-UTF-8 CSV import, Blob-based downloads, macOS/Linux native save-dialog fallback, double-submit protection, `aesKey` zeroization, and ID-less import rollback, expanding the verified suite to 2,549 unit tests across 270 files plus 102 Rust tests.

## 7.1.2.0 - Hardened Storage Migration Rekeying & Native Desktop/Android Storage Protection

### Fixed & Hardened

- **Prevented native-to-IndexedDB storage downgrade on Desktop and Android.** Blocked `migrateActiveVaultStorageToWaSqlite` and `useSettingsStorageMigration` on Tauri desktop runtimes (`wa-sqlite-desktop-native-storage-preferred`) alongside the existing Android guard so desktop vaults remain safely stored in the Rust-managed native `kalderashield.db` file with 64 MiB Argon2id instead of moving to WebView IndexedDB.
- **Passkey re-wrapping across the migration salt boundary.** Updated `runVaultStorageMigration` to re-wrap embedded `passkeyPrivateKeyBundle` entries (`reWrapPasskeysInVaultItems`) from the source key to the newly minted target key before writing and verifying the migrated target repository, zeroizing both keys in `finally`.
- **Atomic file attachment re-encryption during migration.** Updated `migrateActiveVaultStorageToWaSqlite` to re-encrypt vault-key-protected AES-GCM attachments from the pre-migration key to the promoted key via `reencryptAttachmentsForVaultKeyChange`, automatically rolling back the active backend marker and repository if attachment re-encryption fails.
- **Dynamic Settings storage engine status card & 12-locale i18n polish.** Replaced static `"Current: OPFS" / "Target: wa-sqlite"` badges in `SettingsStorageMigrationCard` with live runtime/backend detection (read-only status badges on Desktop, Android, and browsers already using `wa-sqlite`; migration button shown only on legacy web OPFS vaults), corrected Turkish diacritics in `src/i18n/locales/tr.ts`, and synchronized all 12 locales and 2,533 unit tests.

## 7.1.1.0 - Hardened HIBP Rust IPC Bridge, Zero-External-Network WebView CSP & Offline Local HIBP DB

### Added

- **Zero-dependency Rust local offline HIBP SHA-1 scanner (air-gap mode).** Added `select_hibp_local_file`, `validate_hibp_local_file`, and `check_hibp_local_file` Tauri commands executing O(log N) binary search directly on disk over user-supplied sorted HIBP SHA-1 files (`< 1 MiB` RAM on 40 GB+ databases, zero network requests, strict `40-hex:count` header validation) with a 1-click Local DB picker and badge in Security Audit across all 12 locales.
- **Rust HIBP k-anonymity IPC bridge (`fetch_hibp_range`).** Routed desktop and Android HIBP range lookups through Rust (`reqwest` + `rustls` + `webpki-roots`) with strict 5-hex prefix validation, disabled redirects (`Policy::none()`), `Add-Padding: true`, and a 512 KiB response ceiling.
- **Zero external internet access in Tauri WebView CSP.** Removed `https://api.pwnedpasswords.com` from `src-tauri/tauri.conf.json` `connect-src` (`connect-src 'self' ipc: http://ipc.localhost`).

### Fixed & Hardened

- **Air-gap network policy lease for web-mode HIBP.** Gated `api.pwnedpasswords.com` behind a short-lived `acquireHibpOriginLease()` restricted to `fetch` only (blocked on `XHR`, `WebSocket`, `sendBeacon`, `EventSource`, and when HIBP is idle/off).
- **HIBP memory hygiene, CSPRNG shuffling, circuit-breaker, and honest audit scoring.** Cleared `prefixCache` on vault lock (`registerOnCloseSession`), replaced plaintext-password state keys with `pwnedByItemId`, shuffled batch lookup order via CSPRNG (`secureRandomIndex`), added `AbortSignal`, manual rescan, live progress, and an offline circuit-breaker (`429` / consecutive failures), and excluded breached passwords from the "Strong / Secure" count.
- **CI stability.** Pinned `ossf/scorecard-action` to `v2.5.0` until upstream resolves `ossf/scorecard-action#1752`.

## 7.1.0.0 - Vault-Backed WebAuthn Passkey Provider (Desktop, Extensions & Android 14+)

### Added

- **Vault-backed WebAuthn Passkey Provider (ECDSA P-256 / `ES256`).** Implemented full W3C WebAuthn credential creation and assertion signing (`passkeyCbor.ts`, `passkeyProvider.ts`) with private keys wrapped inside the vault via HKDF-SHA-256 + AES-256-GCM, automatic re-wrapping on master password rotation, and portable backup support.
- **Desktop AEAD Native Messaging passkey bridge & trusted approval modal.** Added authenticated `passkey_create` and `passkey_get` IPC channels in Rust (`native_messaging.rs`, `lib.rs`) paired with a foreground desktop approval dialog (`ExtensionPasskeyModal`, `useExtensionPasskeyListener`) that lets users inspect the exact origin/RP ID and account or fall back to Windows Hello / Touch ID / YubiKey in one click.
- **Browser extension WebAuthn interceptor (Chrome, Edge, Firefox, Safari).** Added strict-origin `MAIN`-world (`webauthn-inject.ts`) and `ISOLATED`-world (`webauthn-relay.ts`) WebAuthn interception with a popup toggle and instant native fallback.
- **Android 14+ (API 34+) Credential Manager (`CredentialProviderService`).** Added a K-1 trust-boundary-compliant Android Credential Provider (`KalderaShieldCredentialProviderService`, non-exported `PasskeyProviderActivity` relay, synchronized/bounded `PasskeyRequestRegistry`, `PasskeyResultMailbox`, `AndroidPasskeyBridge`, and `android:apk-key-hash:` origin verification) wired into the shared approval modal and enforced by `security:android-autofill-boundary` (35 checks).
- **Updated `/urun/passkeys/` website documentation & security hardening.** Refreshed English and Turkish Passkey product documentation to reflect the real Passkey Provider architecture, expanded test coverage to 2520 unit tests across 270 files (90.73% lines), and synchronized all 12 website locales.

### Fixed

- **Passkey vault UX & preservation bugs.** Fixed `VaultFormModal` preserving WebAuthn passkey fields on edit, fixed `PasskeyDetail` display, restored `authenticatorAttachment` fidelity, and prevented form data loss on validation errors.
- **CodeQL & Rust security advisories.** Resolved CodeQL alerts #84/#85 (`escAttr` HTML attribute sanitization in `kalderashield-website/scripts/build-pages.cjs`), enforced strict `postMessage` origin verification in extension bridges, resolved `cookie` RustSec advisory, and enforced `.gitignore`/`.zcodeignore` parity.

## 7.0.31.0 - Design system refresh, Light Mode & Secret Key cold-start fix

### Added

- **Self-hosted Inter & JetBrains Mono typography.** Bundled `@fontsource-variable/inter`
  and `@fontsource-variable/jetbrains-mono` offline-first `.woff2` fonts into the
  application and sealed them in the asset integrity manifest.
- **Full Light Mode & muted dark design tokens.** Added complete `html.light`
  theme support across all 5 color palettes with a Dark/Light toggle in Settings,
  refined dark accents to glare-free muted tones (sage-emerald `#4ea885` default),
  and harmonized browser extension Shadow DOM surfaces with the desktop palette.
- **Spacious 3-column desktop vault layout & tabbed Settings.** Narrowed the
  navigation (`240px`) and vault list (`350–380px`) columns, turned smart folders
  into compact single-line filter rows with a collapsible desktop folder drawer,
  added deterministic tinted item avatars and hover quick-copy buttons, added
  syntax-colored revealed passwords (`ColoredPassword`), keyboard shortcut hints
  (`Ctrl K`, `Ctrl L`), and category filter tabs in Settings.

### Fixed

- **Desktop Secret Key cold-start hydration.** Subscribed `LockScreen` and
  `SettingsPanel` reactively to desktop OS secure-storage initialization so
  Secret Key generation and the Emergency Kit card appear immediately on cold
  start when the OS credential store becomes ready.
- **Accurate auditing & human-readable metadata.** Non-password items (payment
  cards, secure notes, identities, passkeys) are no longer flagged as `%0` weak
  passwords in item detail or Security Audit; timestamps now display in
  localized human-readable format with raw ISO tooltips, percentages follow
  locale placement without line wrapping, the top-bar alert dot reflects real
  active findings, and internal app password fields opt out of extension icon
  overlay via `data-kalderashield-ignore="true"`.

## 7.0.30.0 - Browser extension visible generator preview & password update prompts

### Added

- **Visible inline password generator preview in browser extensions.** Clicking
  "Generate New Secure Password" inside the KalderaShield field dropdown now
  opens an inline Shadow DOM preview card showing the CSPRNG-generated password
  in clear color-coded monospace text with Show/Hide toggle, 16/20/24-character
  length pills, Regenerate, Copy (30s auto-clear), and Use Password controls.
- **In-place password update prompt for existing saved credentials.** Changing a
  password on a saved site (including SPA/AJAX forms and password-change pages
  without a username input) now prompts to update the existing vault entry
  instead of duplicating it, preserves the previous password in
  `passwordHistory`, refreshes the Rust Native Messaging cache immediately, and
  supports all 12 extension languages.

### Fixed

- **Change-password form field detection & closed Shadow DOM interaction.**
  Generating or submitting passwords on multi-field password-change forms now
  targets new/confirm password inputs without overwriting `current-password`
  fields, and clicks inside the closed Shadow DOM generator panel no longer
  dismiss the dropdown prematurely.

## 7.0.29.0 - Security architecture hardening

### Security

- **Fail-closed session gate on `update_rust_active_vault_key`.** Updating the
  in-memory Rust vault key now requires an already-active `CredentialSession`
  and an exact 32-byte key length, closing a potential lock-screen session-gate
  bypass.
- **Rust session memory hygiene & OS page locking.** Unlocked Rust sessions no
  longer retain raw master password, backup password, or account secret key
  bytes in RAM; rotation verification uses a per-session CSPRNG-keyed
  HMAC-SHA256 verifier, and the active vault encryption key is pinned with
  `VirtualLock` (Windows) / `mlock` (Unix) and zeroized on drop.
- **Desktop secure storage allowlist, macOS Keychain & Rust-only biometric
  sealing.** Native desktop secure storage now enforces a strict `KNOWN_KEYS`
  IPC allowlist, enables Apple Keychain support on macOS (`keyring`
  `apple-native`), and seals desktop biometric bundles inside Rust with
  XChaCha20-Poly1305 + AAD using a Rust-only OS keychain key that is never
  exposed to JavaScript.
- **Complete AES-256-GCM AAD binding.** Vault item rows (OPFS and wa-sqlite),
  encrypted backups (including offline `kalderashield-cli`), 24-word recovery
  bundles, and new vault attachments now authenticate canonical Associated Data
  (`aadVersion: 1`) while preserving full backward compatibility with existing
  data.
- **Rollback-protected sync & conflict preservation.** Sync envelopes
  (`kalderashield-sync-v2`) embed a monotonic `syncGeneration` inside the
  authenticated ciphertext to fail closed on replay/rollback attacks
  (`sync.rollbackDetected`) and preserve non-destructive conflict copies on
  near-simultaneous edits.
- **Hardened Linux screen-capture detection.** System probe binaries
  (`pw-dump`, `busctl`, `dbus-send`) are resolved strictly from `/usr/bin` and
  `/bin` with a cleared environment instead of searching user `PATH`.

## 7.0.28.0 - Android Autofill, lock screen scroll & vault setup hardening

### Fixed

- **Android Autofill no longer opens to a black screen.** Dataset-level
  authentication now relays through a dedicated non-exported
  `AutofillAuthActivity` and in-process `AutofillResultMailbox`, excludes
  KalderaShield's own package from self-autofill, reclaims stale WebView
  processes cleanly, and supports two-step username-only web login flows.
- **Android lock and setup screens scroll cleanly at large font sizes.** The
  root `splash-root` overflow lock is cleared once the app mounts, the lock
  screen uses a scrollable container with `viewport-fit=cover`, and
  `MainActivity` applies `adjustResize` plus navigation-bar and IME window
  insets so bottom controls stay reachable when large display/font scaling or
  the soft keyboard is active.
- **Vault setup no longer corrupts state on double submission.** Master
  password setup is serialized with a single-flight guard and a locked submit
  state in the UI, and `setupMaster` / `setupMasterWithHash` now roll back
  transactional database state completely if an error occurs before commit.

### Changed

- **Debug builds derive Argon2id keys at native speed.** `argon2` and `blake2`
  now compile with `opt-level = 3` under `[profile.dev]` (release profiles
  unchanged), eliminating multi-second setup and unlock stalls during Android
  and desktop development testing.
- **Clean extension credential teardown on lock.** Locking the vault now clears
  extension credentials before closing the native session so background
  teardown stays quiet.

## 7.0.27.0 - Android update channel

### Fixed

- **The Android update check works.** On 7.0.26 every check failed with
  "Failed to fetch": `github.com` redirects `android-latest.json` to a download
  host that sends no CORS header, so the webview could never read the response
  and no CSP entry could have fixed it. The manifest is now read in Rust, the
  way the desktop updater already reads its own, and handed to the page.
- **A failed check no longer looks like "up to date".** The Android channel
  reports the failure, so the settings card says the check could not run
  instead of staying silent.

### Security

- **The webview no longer reaches GitHub at all.** With the read moved to Rust,
  the `connect-src` allowance for `github.com` and
  `objects.githubusercontent.com` is gone, and so is the air-gap exemption that
  existed only for that fetch. The Rust command follows redirects only to the
  release hosts over HTTPS, at most five hops, and refuses a body over 256 KiB.
- The command verifies TLS against the Mozilla roots compiled into the binary.
  The Android platform verifier would need a Kotlin component and a JNI
  hand-off this app does not have, so it would have failed every request.

### Upgrade note

- Android users on 7.0.26 have to install this APK once by hand: the broken
  check cannot announce its own fix. From this release on the channel works.

## 7.0.26.0 - Update visibility

### Changed

- **The update check runs on every start.** It used to run at most once every
  24 hours, so a user who launches the app daily saw it only when the interval
  happened to have elapsed -- indistinguishable from "the app never checks".
- **The update banner shows what changed.** The release notes from the manifest
  are available behind a "What's new" toggle, collapsed so the banner stays a
  banner. The notes are now read from this changelog rather than from the
  generated release-notes artefact, which listed checksums and warnings instead
  of changes.
- Closing the banner with the X remembers the version, so the same release is
  not announced again; "Later" only hides it until the next start. A newer
  release always announces itself.

### Fixed

- **Android update check was blocked by the air-gap policy.** The check reads
  `android-latest.json` with `fetch()`, and the policy blocks every webview
  request that is not explicitly allowed, so every attempt produced a
  *critical* `network.blocked` security event and the channel could never
  succeed. The manifest URL now has the same narrow exemption the HIBP range
  lookup has: one origin, one exact path, no query string.
- **A failed release no longer burns the extension version.** AMO accepts a
  given version once; when a release failed after signing, the next attempt got
  `409 Conflict` and published an unsigned XPI, which Firefox Release refuses to
  install. The packaging step now retrieves the artifact AMO already signed for
  that version and uses it.
- **The publish job accepts artifact metadata written on another OS.** Windows
  build jobs write `metadata.json` with backslashes and the publish job reads it
  on Linux, where the path resolved outside the evidence directory and the
  release failed after every build had succeeded.

### Security

- The packaged extension manifest is checked against `package.json`, so a stale
  build cannot be uploaded under an old version number.

## 7.0.25.0 - Update channels

### Added

- **Windows is published in the main release.** It previously existed only as a
  separate unsigned preview, which meant a Windows client never saw an update:
  the manifest had no `windows-*` entry at all. Windows now ships with the other
  platforms and the app updates itself in place.
- **Android has an update channel.** The Tauri updater does not support Android,
  so the release publishes `android-latest.json` and the app reads it, compares
  versions and opens the APK download; Android then updates in place because the
  APK carries the same release keystore and a higher `versionCode`.

### Fixed

- **The updater manifest pointed every download at a release that does not
  exist.** `package.json` carries a 4-part version (`7.0.25.0`) and the release
  is published under the trimmed tag (`v7.0.25`); the generator rebuilt the tag
  as `v7.0.25.0`, so the manifest was served correctly while every URL inside it
  returned 404. The tag now comes from the workflow.

### Security

- Windows artifacts are published without an Authenticode signature and are
  declared as such: `vars.ALLOW_UNSIGNED_PLATFORMS` (or the committed
  `release/release-config.json`) names the platforms that may ship unsigned, the
  manifest carries `unsigned_platforms`, and the app tells the user before the
  install starts. The Tauri minisign signature still verifies the payload on
  every client. A selected platform with neither a certificate nor a declaration
  fails the release before anything is built.
- Dependency advisories resolved in `rustls-webpki`, `webpki-root-certs`,
  `tokio` and `ctutils`.

## 7.0.18.0 - Rebrand

### Breaking Changes

- **Product renamed to KalderaShield.** The application identifier is now `com.kalderashield.desktop`.
- **Local data directory changed.** Existing vaults live under `%APPDATA%\com.hafgit99.aegisvault7\`. The new release reads and writes `%APPDATA%\com.kalderashield.desktop\`, so a fresh vault is created on first launch. Back up any existing vault data before updating.
- **Vault database renamed** to `kalderashield.db` (was `aegis_sqlite.db`).
- **Sync file names changed.** WebDAV and S3 now store `vault.ks` in a `KalderaShield/` directory (was `vault.aegis` in `AegisVault/`). Point existing sync targets at the new path or re-pair the provider.
- **Export/import file extension** is now `.ks` (was `.aegis`).
- **Browser extension ID changed** to `kalderashield@hafgit99.com` (was `aegisvault7@hafgit99.com`). Extensions already installed under the old ID will not be updated by the store; remove the old copy before installing this release.

### Renamed Identifiers

| Item | Previous | Current |
| --- | --- | --- |
| Application identifier | `com.hafgit99.aegisvault7` | `com.kalderashield.desktop` |
| Browser extension ID | `aegisvault7@hafgit99.com` | `kalderashield@hafgit99.com` |
| Native messaging host | `com.hafgit99.aegisvault7` | `com.kalderashield.desktop` |
| Android package | `com.hafgit99.aegisvault7` | `com.kalderashield.desktop` |
| GitHub repository | `hafgit99/aegis-vault-v7` | `hafgit99/kalderashield` |

The `.desktop` suffix is deliberate: Tauri warns when a bundle identifier ends
in `.app`, because that collides with the macOS application bundle extension
and can break notarisation.

### Security

- The IPC session data key context changed, so a desktop app and browser extension must be updated together. Mismatched versions fail closed rather than falling back to an unauthenticated session.
- **Uninstalling no longer deletes the vault.** The NSIS pre-uninstall hook removed the application data directory, which for a password manager meant losing every stored credential with no warning and no backup. Vault data under `%APPDATA%\com.kalderashield.desktop` now survives an uninstall.

### Fixed

- **Android release signing was reading the wrong environment variable names** and would have published every release APK unsigned. The workflow exports `KALDERASHIELD_ANDROID_*`; Gradle was reading `AEGIS_ANDROID_*`, so `releaseSigningConfigured` was always false and the failure was only a log warning.
- **The Android target did not compile.** A rebrand rename had truncated the `package` declaration to `ckage` in all 15 Kotlin sources, the Gradle namespace disagreed with the `R` class the autofill bridge imports, the manifest referenced a style resource that no longer existed, and the ProGuard keep rules still named the pre-rebrand package, which would have stripped the autofill service and the JavaScript bridges from minified builds.
- **The updater reads only from GitHub Releases.** The `update.aegisvault.xyz` endpoint is gone from the configuration and from both content security policies.
- The Turkish Android strings had been written with corrupted multi-byte characters and no longer parsed as valid Turkish.

### Signing

- Android release artifacts are signed with a JKS keystore whose certificate subject is `CN=KalderaShield, O=KalderaShield, C=TR`, valid until 2054. JKS is used instead of PKCS12 because PKCS12 cannot hold a key password that differs from the store password, so a PKCS12 keystore has one password guarding both. The keystore, its two passwords, and the base64 form used by CI are new; the previous identity was never published, so no installed app is stranded by it.
- Installs signed with the previous certificate cannot be updated by this one and must be removed first.

## 7.0.7.0 - Code Review Remediation (Unreleased)

### Breaking Changes

- **Share links: key derivation moved from HKDF-SHA256 to Argon2id.** Share links created before this release can no longer be opened. The previous format derived the decryption key with a single HMAC-SHA256 extract/expand pair, which is a fast KDF rather than a password-hardening function, and accepted share passwords as short as 4 characters. The new format requires a share password of at least 12 characters and derives the key with Argon2id (32 MiB, 3 iterations) inside the WASM KDF. Links generated by older builds fail to decrypt with a clear error instead of silently returning garbage. **Users who still need an older link must re-share the item from the sending device.**
- Share link expiry is advisory only. The expiry timestamp travels inside the encrypted envelope, so a recipient who has the link can always decrypt it regardless of the stated expiry.

### Security

- Vault database integrity failures are no longer swallowed into an empty vault. A failed integrity HMAC now surfaces as an explicit error instead of silently rendering an empty vault and then re-signing the tampered state on the next write.
- OPFS persistence no longer reports success when nothing was written. Missing `createWritable` support, a failed mirror write, or a timeout now return `false`; the OPFS file handle is aborted on failure so a rejected write cannot leave the file handle locked.
- Desktop/OPFS vault file reads and writes enforce the same size limit in both directions.
- `wa-sqlite` access is serialized through a promise queue with `PRAGMA busy_timeout = 5000`, so overlapping writes can no longer roll back each other's uncommitted transaction.
- Biometric unlock now honours the brute-force lockout: the lockout check runs before `verifyMasterPassword` on the biometric path as well, failed biometric attempts increment the counter, and the automatic prompt is suppressed while a lockout is active.
- The recovery-key bundle is invalidated on every `changeMasterPassword` path, so a recovered master password can no longer keep opening the vault after the password was rotated.
- Automatic vault snapshots are actually triggered: the snapshot check runs on lock, before the decrypted session state is destroyed.
- Background auto-lock is honoured on window return. Previously a throttled or suspended timer was cancelled unconditionally, leaving the vault unlocked; the minimum background delay is no longer forced to 60 seconds.
- Sync conflict detection no longer uses date-only timestamps, which silently dropped every same-day remote edit and then overwrote it.
- CI now runs the security gates it defines: lint, dependency audit, CSP strict-style gate, no-JS-master-password gate, session-gate authorization check, fuzz tests, gitleaks, and the 12-locale i18n key parity audit. Unsigned desktop releases are blocked before artifact upload.
- Automated vault audits score passwords with zxcvbn instead of a purely heuristic score.

### Fixed

- Saving a vault item from the edit modal now surfaces a failure message instead of reporting success when persistence fails; confirmation modals await their handler and are guarded against double submission.
- The recovery modal clears its resolved master password, recovery input, and new-password fields when it closes, so a recovered secret no longer lingers in React state for the remaining lifetime of the lock screen.
- Changing a password in Settings no longer leaves a timer that re-exports a plaintext file after the settings view is closed.
- Native screen-capture listeners are bound once and torn down correctly, instead of leaking on every re-render.
- A failed chunk load during application bootstrap now shows a fatal error screen and records a security event instead of leaving the splash screen up forever.
- The i18n audit now parses both quote styles and reports non-canonical key quoting directly, instead of misreporting a present key as missing.

## 7.0.2.0 - Security Hardening (Unreleased)

### Added

- Full Mozilla Public Suffix List (10k+ rules, SHA-256-pinned snapshot) baked into the browser extension and the Rust IPC host via `scripts/generate-psl-data.cjs`, replacing the curated subset; standard wildcard (`*.ck`) and exception (`!www.ck`) rule semantics for eTLD+1 matching (`npm run psl:generate` to refresh).
- Per-frame XChaCha20-Poly1305 AEAD encryption for the extension bridge IPC channel (protocol v2) with session-key derivation from the pairing token, fail-closed frame rejection, and session revocation via pairing-token rotation.
- Vault-database integrity framing: HKDF-derived HMAC over canonical state with a monotonic `versionCounter`; tampering and rollback are rejected on load with critical security events.
- User-visible vault database rollback alert surfaced through the notification system (`useVaultRollbackAlert`).
- Safe share links: recipients now decrypt with a user-chosen share password via HKDF-SHA256 — the decryption key is no longer embedded in the URL fragment.
- React ErrorBoundary around the unlocked tree that locks the vault and clears decrypted state on render crashes.
- Inline WASM-backed KDF write-block so degraded Argon2id memory profiles can never persist weaker parameters into the vault.
- Extension autofill hardening: mandatory background-side domain gate (including for URL-less credentials), insecure-HTTP per-fill consent dialog, form-bound password refill, payload schema validation, and full-PSL domain matching.
- Visible Argon2id memory-degradation warning in the Crypto Shield panel with active vs requested memory profile.
- LockScreen accessibility: programmatic labels for password fields, `aria-invalid` state, `role="alert"` error regions, and `role="status"` caps-lock notice.
- Biometric security-level indicator in Settings distinguishing hardware-bound (AndroidKeyStore auth-bound / WebAuthn PRF) from software-convenience unlock.
- External audit scope document (`docs/EXTERNAL_AUDIT_SCOPE.md`).

### Changed

- Biometric unlock migrated to hardware-bound storage: Android uses an auth-bound AndroidKeyStore wrapping key with BiometricPrompt CryptoObject (legacy registrations rotate automatically on next unlock); the wrapping secret is never stored inside the persisted bundle.
- Remembered Secret Key is fail-closed: it is only stored when OS secure storage is available.
- Dev server binds to `127.0.0.1` by default (`TAURI_DEV_HOST` override preserved for Android device testing).
- Tauri updater plugin registered and wired for signed updates.
- Windows pairing-token ACL hardening is fail-closed; IPC port probing no longer sprays the token to non-target ports.
- SettingsPanel and VaultWorkspace render isolation: translator and cloud-sync state no longer drill through props (`useLanguage()` in leaves, `SyncSettingsProvider` + memoized `useSettingsSync`, bulk-selection state owned by the vault workspace) — unrelated settings/vault state changes no longer re-render those subtrees.
- Recovered performance headroom measured with render counters: 10 unrelated parent re-renders no longer produce 12 full vault renders (now 0).

### Security

- Rotated the Android keystore signing password to a CSPRNG value and moved signing secrets outside the OneDrive-synced project directory (fail-closed signing checks verify the new location).
- Zeroized the master password on every exit path of the Rust KDF commands and restricted session-secret callbacks to byte arrays only (no JS master-password strings).
- Enforced KDF floors for sync-config envelopes (v2 format with per-save random salt, transparent v1 migration).
- Auto-lock now uses a wall-clock deadline: hiding the window can no longer cancel or postpone the lock timer.

## 7.0.1.0 - Release Candidate Hardening

### Added

- Automated "No-JS-Master-String final gate" script to scan source code for forbidden master-password plain string patterns, enforcing a strict count-based allowlist across authorized files.
- Android evidence-boundary documentation that separates automated release-gate proof from manual device-only claims for Autofill, biometric, document picker, FLAG_SECURE, and mobile UI behavior.
- Android Autofill save-candidate handling so Android can offer to save newly registered credentials and KalderaShield opens a prefilled new-login form after user approval.
- Desktop release gate with lint, version consistency checks, unit tests, web build, extension build, Tauri build, artifact collection, signing report generation, release notes generation, and evidence verification.
- Desktop release evidence files: `metadata.json`, `SHA256SUMS.txt`, `DESKTOP_MANUAL_SMOKE_CHECKLIST.md`, `DESKTOP_SIGNATURES.md`, `RELEASE_NOTES.md`, and release evidence `README.md`.
- Desktop signing report support for Windows Authenticode, macOS codesign/spctl checks, and Linux artifact signing policy notes.
- Desktop version consistency gate across `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, and `src-tauri/Cargo.lock`.
- wa-sqlite migration UI smoke coverage and active-backend migration safety gates.
- wa-sqlite restored-backend restart routing coverage so unlock, backup reads, and import writes prove they use the promoted repository after app initialization.
- Android release gate evidence for signed APK candidates, fresh install checks, artifact metadata, SHA-256 hashes, ABI checks, signing checks, and device smoke reports.
- Android Autofill provider flow with diagnostics, domain/package validation, stale-request protection, and browser compatibility notes.
- Android document picker flows for encrypted backup export, plain JSON export, encrypted import, attachment download, and Emergency Kit saving.
- Emergency Kit generation during first-run setup and from Settings after unlock.
- Crypto donation page with wallet addresses, QR codes, copy actions, and Turkish/English/Chinese UI support.
- Playwright smoke coverage for setup, unlock, create item, lock/unlock, Settings import/export, wa-sqlite migration UI, Emergency Kit download, donation page visibility, and TR/EN/ZH language switching.
- Platform WebAuthn passkey management actions for create, authenticate, sign-count/last-used persistence, and delete from Settings.

### Changed

- Refined Android background behavior so normal idle auto-lock pauses while the app is hidden, leaving background locking to the runtime security delay instead of immediately requiring master password re-entry.
- Strengthened desktop release documentation with local build, evidence, signing, and release notes procedures.
- Expanded Android readiness documentation for signed APKs, physical-device smoke testing, safe-area behavior, backup/import flows, Autofill validation, and biometric release checks.
- Improved Android UI safe-area handling across lock screen, dashboard, navigation, Settings, item detail, and modal surfaces.
- Refined dashboard, item detail, Security Analysis, Password Manager, Donation, Trash, and Settings layouts for mobile usability.
- Reworked backup/export/import flows to prefer explicit native save/open paths on desktop and Android.
- Updated release candidate process so generated artifacts are not considered publishable unless evidence metadata, checksums, signing report, manual checklist, and release notes are coherent.

### Security

- Enforced no-JS-master-string memory safety bounds using an automated final gate, eliminating unused helpers like `withSessionMasterPassword` and legacy attachment rotation code, and gating all remaining occurrences under strict baseline counts.
- Hardened browser extension password generation by removing `Math.random`, replacing modulo selection with rejection-sampled CSPRNG indexes, and using CSPRNG Fisher-Yates shuffling.
- Raised biometric PBKDF2-SHA256 wrapping cost for new WebAuthn and Android native biometric bundles to 600,000 iterations.
- Hardened extension IPC pairing token validation with constant-time comparison and Unix/macOS `0600` token-file writes.
- Replaced deprecated WebDAV Basic Auth `unescape` encoding and aligned HTTP local-network exceptions with RFC 1918 loopback/private-host checks.
- Bounded the imported WebCrypto AES-GCM key cache at twenty entries.
- Replaced production master/backup session getter usage with scoped session-secret callbacks across storage, attachments, Settings, biometric setup, encrypted export, and sync flows.
- Removed legacy custom crypto decrypt/KDF fallback primitives from production paths; old backup/database compatibility now fails closed instead of using pure-JS SHA/HMAC/HKDF/simulated-Argon2id/AES helpers.
- Switched WebCrypto AES-GCM IV generation to fresh 12-byte CSPRNG nonces for every encryption operation.
- Clear imported WebCrypto AES-GCM key references on vault session close.
- Hardened air-gap defense with stricter Tauri CSP directives and runtime WebRTC blocking.
- Removed insecure random fallback behavior; cryptographic randomness requires WebCrypto CSPRNG.
- Replaced non-standard TOTP generation with RFC 6238-compatible behavior.
- Reworked master session handling away from plaintext string persistence: routine vault item reads, writes, trash operations, and demo reseeds now use a scoped session vault encryption key, while remaining master-secret edges stay documented for the native adapter phase.
- Added brute-force protection, stronger password minimums, and safer master password rotation messaging.
- Replaced static vault item KDF salt behavior with per-vault salt handling.
- Rejected legacy XOR attachment records and migrated secure legacy attachment formats through authenticated encryption paths.
- Added air-gap style network policy enforcement around allowed HIBP range checks.
- Added structured security error taxonomy and security event logging patterns.
- Added Android FLAG_SECURE protection for sensitive screens.
- Added HIBP k-anonymity checks for breach-risk signals where enabled.
- Hardened passkey RP ID validation so invalid host syntax, IP-address RP IDs, overlong labels, paths, schemes, and malformed domains are rejected before a WebAuthn ceremony starts.

### Fixed

- Fixed Android Autofill return/save flows that could leave the app on a black privacy-shield screen after switching back from the browser.
- Fixed broken top-right refresh behavior after unlock.
- Made the large add-item action consistently visible.
- Removed personal email example text from the new password item form.
- Fixed attachment download/save behavior while preserving delete behavior.
- Fixed Android backup export/import file picker flows and clarified user-selected destinations.
- Fixed dashboard control panel navigation behavior.
- Fixed Android Autofill flow so selected credentials return to the target app and fill supported browser fields.
- Fixed mobile lock button visibility in the dashboard header.
- Fixed Settings master password change warning so users understand re-encryption impact before proceeding.
- Fixed browser-fallback OPFS persistence so a fast reload after saving a vault item cannot restore stale pre-save data.
- Fixed wa-sqlite migration parity by preserving source item timestamps during promotion validation.
- Fixed Windows backup export failure paths by requiring native Argon2id on desktop and surfacing file-save errors instead of silently falling back.
- Fixed Windows biometric/FIDO settings layout so passive status text and activation buttons remain readable at intermediate desktop widths.
- Aligned mobile sidebar branding with the launcher icon and improved safe-area spacing.

### Validation

- No-JS-Master-String final gate scan and unit test suite successfully verified; integrated as a blocking step in the unit test lifecycle.
- Signed Android release gate passed with device, fresh-install, and evidence on commit `1df341ec15938da9dad2a8304181dc902013b242`; evidence folder: `release-local/android/2026-07-01T12-41-48-852Z`.
- Linux and macOS desktop artifact evidence passes standard local verification after regenerating platform release notes and signing reports; runtime smoke is deferred because no target Linux/macOS devices are available in this workspace, so those artifacts remain internal candidates until platform testing is completed.
- Unit suite baseline: 118 test files and 926 tests passed in the latest recorded full unit run during release-gate work.
- E2E smoke suite includes 24 passing Chromium smoke scenarios, including setup/unlock, item lifecycle, reload persistence, mobile viewport smoke, wa-sqlite migration UI, Emergency Kit, donation, language switching, encrypted import/export, and confirmed plain JSON export coverage.
- Coverage and mutation thresholds are documented in `docs/QUALITY_GATES.md`.
- wa-sqlite final gate unit run passed: 9 focused files and 128 tests.
- Android release and desktop release evidence workflows are documented in `docs/ANDROID_READINESS.md` and `docs/RELEASE_PLAN.md`.

### Known Limitations

- wa-sqlite can be promoted to the active backend after explicit migration and safety gates pass; fresh installs/default-backend policy remains a separate release decision.
- Public desktop release artifacts should be signed before distribution. Unsigned artifacts are suitable only for internal diagnostics.
- Android biometric behavior still requires final validation on supported physical devices before public release claims.
- Browser Autofill behavior depends on Android/browser provider support and user Autofill provider selection; Chrome may require disabling Google Password Manager Autofill or selecting KalderaShield as the active provider.
- Sync/WebDAV is not yet treated as a final public release feature.
- Lost master passwords, lost Account Secret Keys, and lost backup passwords cannot be recovered by the app.
