# F-Droid & IzzyOnDroid Submission Guide (2026)

This guide covers publishing **KalderaShield** (`com.kalderashield.desktop`) on **IzzyOnDroid** (fast track using signed GitHub Release APKs) and **official F-Droid** (source-built, signed by F-Droid).

---

## 1. Repository Readiness Checklist

All repository-side prerequisites are verified and tracked in git:

- **OSI License:** `Apache-2.0` (`LICENSE` at repo root)
- **Zero Proprietary SDKs:** No Google Play Services (`com.google.android.gms`), no Firebase, no Crashlytics, no proprietary analytics or ad libraries (`src-tauri/gen/android/app/build.gradle.kts` uses pure AndroidX, Kotlin, Material, and Tauri Rust).
- **No Google Encrypted Dependency Blob:** `dependenciesInfo { includeInApk = false; includeInBundle = false }` is configured in `src-tauri/gen/android/app/build.gradle.kts` and permanently enforced by `scripts/security-release-hardening.cjs`.
- **Fastlane Metadata:** Standard `fastlane/metadata/android/` tree (`en-US` and `tr-TR`) containing `title.txt`, `short_description.txt` (≤ 80 chars), `full_description.txt` (≤ 4000 chars), `changelogs/<versionCode>.txt` (≤ 500 chars), `icon.png` (512×512), `featureGraphic.png` (1024×500), and real mobile `phoneScreenshots/*.png`.
- **Automated Verification:** Run `npm run android:fastlane:verify` before tagging a release.
- **APK Size Note for IzzyOnDroid:** GitHub Releases attach ABI-split APKs alongside a universal APK:
  - `app-universal-arm64-v8a-release.apk` (~12.1 MiB — **well under IzzyOnDroid's 30 MiB limit**)
  - `app-universal-armeabi-v7a-release.apk` (~9.7 MiB)
  - `app-universal-x86_64-release.apk` (~13.0 MiB)
  - `app-universal-universal-release.apk` (~38.6 MiB — exceeds Izzy's 30 MiB single-APK guideline; IzzyOnDroid should track `app-universal-arm64-v8a-release.apk` or the per-ABI splits).

> **Tip on `DEPENDENCY_INFO_BLOCK`:** The `dependenciesInfo` fix takes effect on the first Android APK built after merging this branch (e.g., `v7.1.13`). If IzzyOnDroid's `ApkCheckPack` scan flags `DEPENDENCY_INFO_BLOCK` on `v7.1.12`, mention that `dependenciesInfo { includeInApk = false }` is already merged on `main` and will ship in the next release tag (or cut `v7.1.13` first for a 100% spotless first scan).

---

## 2. Track A — IzzyOnDroid Submission (Fast Track)

IzzyOnDroid accepts new app inclusion requests on **Codeberg**:
- **URL:** https://codeberg.org/IzzyOnDroid/repodata/issues
- Click **New Issue** and fill in the following:

### Issue Title
```text
Include KalderaShield (com.kalderashield.desktop)
```

### Issue Body (Copy-Paste)
```markdown
### App Information
- **App Name:** KalderaShield
- **Package ID:** `com.kalderashield.desktop`
- **License:** Apache-2.0 (`https://github.com/hafgit99/kalderashield/blob/main/LICENSE`)
- **Category:** Security
- **Source Code:** https://github.com/hafgit99/kalderashield
- **Website:** https://kalderashield.com
- **Issue Tracker:** https://github.com/hafgit99/kalderashield/issues
- **Releases:** https://github.com/hafgit99/kalderashield/releases
- **Fastlane Metadata:** Yes, standard structure at `fastlane/metadata/android/` (`en-US` and `tr-TR`, including `icon.png`, `featureGraphic.png`, `phoneScreenshots/`, and `changelogs/<versionCode>.txt`).

### APK Selection Note
Each GitHub Release provides ABI-split signed APKs plus a larger universal APK (~38.6 MiB). Please track the ABI-split APK(s) well under the 30 MiB limit:
- `app-universal-arm64-v8a-release.apk` (~12.1 MiB)
- (Optional additional ABIs: `app-universal-armeabi-v7a-release.apk` ~9.7 MiB, `app-universal-x86_64-release.apk` ~13.0 MiB)

### FOSS & Binary Hygiene
- 100% open-source (Tauri v2 + Rust + React/TypeScript + Kotlin/AndroidX).
- Zero proprietary libraries: no Google Play Services, no Firebase, no trackers, no ads, no cloud accounts.
- `android:allowBackup="false"`, `FLAG_SECURE` enabled, native Android Autofill Service, Android Keystore biometrics, and Android 14+ Credential Manager passkeys.
- `dependenciesInfo { includeInApk = false; includeInBundle = false }` is configured in `src-tauri/gen/android/app/build.gradle.kts` (active from the next release tag onward).
- `INTERNET` permission is declared only for optional user-initiated local-network (LAN) peer sync and optional manual GitHub update checks; the vault itself is strictly offline-first with zero telemetry.
```

---

## 3. Track B — Official F-Droid Submission (Source-Built)

Official F-Droid compiles KalderaShield from source in an isolated Debian container and signs the APK with F-Droid's release key.

### Option 1: Open a Request for Packaging (RFP)
- **URL:** https://gitlab.com/fdroid/rfp/-/issues/new
- **Title:** `KalderaShield - Offline-first open-source password & passkey manager`
- **Body:**

```markdown
* [x] The app complies with the [inclusion criteria](https://f-droid.org/docs/Inclusion_Policy/?title=Inclusion_Policy).
* [x] The original app author has been notified (and does not oppose the inclusion) — *I am the upstream maintainer*.
* [x] All related fdroiddata and RFP issues have been searched for duplicates.

### Link to the source code
https://github.com/hafgit99/kalderashield

### Link to app in another app store
N/A (GitHub Releases; IzzyOnDroid inclusion also requested)

### License used
Apache-2.0

### Category
Security

### Summary
Offline-first open-source password & passkey vault with AES-256-GCM & Argon2id

### Description
KalderaShield is an Apache-2.0 open-source, offline-first password manager and passkey vault built with Tauri v2, Rust, and Kotlin/AndroidX. It stores credentials locally using HKDF-SHA256 subkeys, AES-256-GCM encryption, native Argon2id (64 MiB), and hybrid NIST FIPS 203 (ML-KEM-768) / FIPS 204 (ML-DSA-65) primitives, with zero cloud accounts, ads, or trackers.

Android capabilities include native Android Autofill (fill and save), Android Keystore biometric unlock, Android 14+ Credential Manager passkeys, RFC 6238 TOTP 2FA, FLAG_SECURE screen hardening, `allowBackup="false"`, 24-word BIP-39 Emergency Recovery Kit, and Fastlane metadata in `fastlane/metadata/android/`.

### Build Notes
- Stack: Node.js 26 + Rust stable (Android targets) + JDK 17 + Android NDK r27 + Tauri v2 (`npx tauri android build --apk`).
- No proprietary dependencies (pure AndroidX + Material + Rust crates).
- `dependenciesInfo { includeInApk = false; includeInBundle = false }` is set in `src-tauri/gen/android/app/build.gradle.kts`.
- Fastlane metadata (`en-US`, `tr-TR`) is maintained in `fastlane/metadata/android/`.
```

### Option 2: Draft `fdroiddata` Recipe (`metadata/com.kalderashield.desktop.yml`)

When ready to submit a direct Merge Request to `https://gitlab.com/fdroid/fdroiddata`, use this starting recipe and test locally with `fdroid build -v -l com.kalderashield.desktop`:

```yaml
Categories:
  - Security
License: Apache-2.0
AuthorName: KalderaShield
AuthorEmail: admin@kalderashield.com
WebSite: https://kalderashield.com
SourceCode: https://github.com/hafgit99/kalderashield
IssueTracker: https://github.com/hafgit99/kalderashield/issues
Changelog: https://github.com/hafgit99/kalderashield/blob/HEAD/CHANGELOG.md

AutoName: KalderaShield

RepoType: git
Repo: https://github.com/hafgit99/kalderashield.git

Builds:
  - versionName: 7.1.12
    versionCode: 7001012
    commit: v7.1.12
    subdir: src-tauri/gen/android/app
    output: build/outputs/apk/universal/release/app-universal-arm64-v8a-release-unsigned.apk
    srclibs:
      - rustup@1.27.1
    ndk: r27c
    scandelete:
      - src-tauri/gen/android/gradle/wrapper/gradle-wrapper.jar
      - src-tauri/gen/android/gradlew
      - src-tauri/gen/android/gradlew.bat
    prebuild:
      - pushd ../../../..
      - npm ci --ignore-scripts
      - popd
    build:
      - pushd ../../../..
      - export NDK_HOME=$$NDK$$
      - export ANDROID_NDK_HOME=$$NDK$$
      - $$rustup$$/rustup-init.sh -y --default-toolchain stable --profile minimal
      - source "$HOME/.cargo/env"
      - rustup target add aarch64-linux-android
      - npx tauri android build --apk --target aarch64
      - popd

AutoUpdateMode: Version v%v
UpdateCheckMode: Tags ^v[0-9]+\.[0-9]+\.[0-9]+$
CurrentVersion: 7.1.12
CurrentVersionCode: 7001012
```

> **Note:** F-Droid strips `gradle-wrapper.jar` during scanning and runs its own verified Gradle binary. When opening the MR on `fdroiddata`, F-Droid's CI runs `fdroid scanner` and `fdroid build` to verify Node/Rust toolchain versions inside the F-Droid Debian buildserver image.

---

## 4. Ongoing Release Maintenance

Before every new Android release tag (e.g. `v7.1.13`, `versionCode = 7001013`):
1. Add concise release notes (≤ 500 characters) to:
   - `fastlane/metadata/android/en-US/changelogs/<versionCode>.txt`
   - `fastlane/metadata/android/tr-TR/changelogs/<versionCode>.txt`
2. Run `npm run android:fastlane:verify` to confirm all character limits and PNG dimensions pass.
3. Tag & publish the GitHub Release — IzzyOnDroid and F-Droid automatically pick up both the new APK/tag and the updated Fastlane changelog!
