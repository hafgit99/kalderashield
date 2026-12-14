# SignPath Foundation application — values to submit

Copy-paste reference for the SignPath Foundation open-source code-signing
application at <https://signpath.org/apply>.

**Status: SUBMITTED 2026-12-14 — DEFERRED ON PUBLIC VISIBILITY (ELIGIBLE TO REAPPLY).**
SignPath Foundation reviewed the submission on `2026-12-14` and declined to issue a Foundation certificate at this time solely because the project does not yet meet their public visibility / community adoption threshold (GitHub stars, forks, contributors, independent external discussions). They explicitly encouraged reapplying once broader recognition is established. Active Windows signing track has pivoted to **Microsoft Store (MSIX)** — see [MICROSOFT_STORE_SUBMISSION_2026.md](MICROSOFT_STORE_SUBMISSION_2026.md).

## Preconditions — all met before submitting

| # | Gate | State |
| --- | --- | --- |
| 1 | A Windows release exists on the releases page in the form to be signed | **Met.** `v7.1.12` (29th release) publishes `KalderaShield-7.1.12.0-windows-x64-setup.exe`, `KalderaShield-7.1.12.0-windows-x64.msi`, and `KalderaShield-7.1.12.0-windows-x64-portable.exe` built by GitHub Actions. |
| 2 | `kalderashield.com` resolves and serves the live project site | **Met.** Live over HTTPS with strict CSP and 1-year HSTS. |
| 3 | Code signing policy linked on home page, download page, and repository | **Met.** Live at <https://kalderashield.com/code-signing-policy.html> (12 languages), linked from `/` footer, `/download/` Windows card & footer, and `README.md` / `CODE_SIGNING_POLICY.md`. |
| 4 | Privacy policy matches application network behaviour | **Met.** Live at <https://kalderashield.com/privacy.html> with exact SignPath attestation, air-gap policy, and opt-in HIBP k-anonymity (off by default). |
| 5 | Monitored contact email & GitHub MFA | **Met.** `admin@kalderashield.com` active; MFA enabled on `hafgit99`. |

## Form values

The form at <https://signpath.org/apply> is a HubSpot form whose field labels
occasionally vary. Match each value below to the corresponding live field.

### Project name

```
KalderaShield
```

### Project / repository URL

```
https://github.com/hafgit99/kalderashield
```

### Project home page URL

```
https://kalderashield.com
```

### Download / release URL

```
https://kalderashield.com/download/
```

*(If a separate releases URL field is shown, also provide `https://github.com/hafgit99/kalderashield/releases`.)*

### Code signing policy URL

```
https://kalderashield.com/code-signing-policy.html
```

*(Repository copy: `https://github.com/hafgit99/kalderashield/blob/main/CODE_SIGNING_POLICY.md`.)*

### Privacy policy URL

```
https://kalderashield.com/privacy.html
```

### Licence

```
Apache License 2.0 (Apache-2.0). The full text is in the LICENSE file at the
repository root. Every component is under an OSI-approved licence (MIT, Apache-2.0,
MPL-2.0, ISC, BSD, Zlib); there is no GPL, AGPL, or proprietary component, and no
commercial dual-licensing anywhere in the tree. The third-party inventory is
LICENSE-3RD-PARTY.md.
```

### Project description

Under the 300-character limit (289 chars):

```
KalderaShield is an Apache-2.0 offline-first, zero-knowledge password manager (Tauri 2, Rust, React) for Windows, Linux, Android, and browsers (Chrome Web Store & Firefox AMO). Windows setup.exe, MSI, and portable.exe are built on GitHub Actions with Argon2id, AES-256-GCM, and FIPS 203/204.
```

### Contact email

```
admin@kalderashield.com
```

Communication after submission is by email. Monitor `admin@kalderashield.com`
(including spam/junk folders) after submitting so SignPath follow-ups receive a
prompt reply.

## Reputation & verifiable signals (measured 2026-12-14)

From <https://signpath.org/terms.html>:

> For executable programs that may be downloaded and executed based on our
> signature, we require a certain verifiable reputation.

| Signal | Value |
| --- | --- |
| Published GitHub Releases | **29** (latest: `v7.1.12`) |
| Total GitHub Release Downloads | **1,733** |
| Official Browser Store Approvals | **Chrome Web Store** (`oaeaklikcpdikgdeopmfibjljpdhjbfk`) & **Mozilla Add-ons / AMO** (`kalderashield-extension`) — both live & store-signed |
| GitHub Stars / Forks | 7 stars / 0 forks |
| OpenSSF Best Practices | Passing — all six sections met (<https://www.bestpractices.dev/en/projects/14390>) |
| OpenSSF Scorecard | 7.5+ (<https://scorecard.dev/viewer/?uri=github.com/hafgit99/kalderashield>; 10/10 on Maintained, SAST/CodeQL, Pinned-Dependencies, Fuzzing, CI-Tests, Security-Policy, License, Dangerous-Workflow, Dependency-Update-Tool; 0 npm vulnerabilities) |
| Automated Tests & Coverage | **2,612** unit tests (277 files) + **123** Rust tests + **37** fuzz tests · ≥90% line / ≥80% branch CI coverage gates |
| Supply-Chain & PQ Security | GitHub Actions SHA-pinned workflows, CycloneDX SBOMs, Sigstore Cosign keyless signatures, SLSA provenance, NIST FIPS 203 (ML-KEM-768) & FIPS 204 (ML-DSA-65 `.pqsig`) |
| External Contributors | 0 outside maintainer (disclosed transparently in `CODE_SIGNING_POLICY.md`) |

One additional credibility signal: the prior Trend Micro false-positive
quarantine of an unsigned preview build was reported with full evidence and
resolved by Trend Micro ([fp-evidence §9](fp-evidence-kalderashield-7.0.18.0.md)).

## Checkboxes

- Required — "I have read and agree to the SignPath Foundation Code of Conduct."
- Required — "I agree to allow SignPath to store and process my personal data."
- Optional — "I agree to receive other communications from SignPath." Your choice.

## If asked about single approver or rejected

1. **If SignPath asks about the single approver:** `CODE_SIGNING_POLICY.md`
   already discloses this transparently under "Known gap". Do not invent a
   second approver; only add one if a real trusted collaborator joins.
2. **If rejected on community reputation/size:** Accept politely without
   arguing (their terms note they generally do not debate policy), and pivot to
   **Certum Open Source Code Signing (SimplySign Cloud)** or **Microsoft Store
   (MSIX)** while continuing to grow adoption via Chrome Web Store, Firefox AMO,
   and GitHub Releases.

## After approval

1. Create the project in SignPath and connect `hafgit99/kalderashield`.
2. Configure SignPath artifact rules enforcing `productName = KalderaShield`
   and `productVersion` matching `src-tauri/tauri.conf.json`.
3. Replace the legacy `WINDOWS_SIGNING_CERT_BASE64` step in
   `.github/workflows/release-desktop.yml` with the SHA-pinned SignPath GitHub
   Action (signing `kalderashield.exe`, NSIS setup `.exe`, `.msi`, and portable
   `.exe`) and clear `windows` from `vars.ALLOW_UNSIGNED_PLATFORMS`.
4. Tag a release, approve the signing request manually in SignPath, and verify
   valid Authenticode signatures (`signtool verify /pa /v`) on all Windows
   artifacts.
5. Update `CODE_SIGNING_POLICY.md`, `kalderashield.com/code-signing-policy.html`,
   `kalderashield.com/download/`, and `README.md` to reflect active SignPath
   Foundation signing **before** announcing the signed release.
