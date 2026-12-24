# Code signing policy

This document states which KalderaShield release artifacts are signed, by whom,
under what key custody arrangement, and who is accountable for approving each
signature. It is the page SignPath Foundation asks for, and it is written to be
read by someone who has never seen this project before.

Public version of this document:
<https://kalderashield.com/code-signing-policy.html>

## Windows

Status: **Official Microsoft Store (MSIX) release is LIVE and signed by Microsoft (<https://apps.microsoft.com/detail/9P5HS0KS6JXH>); direct GitHub Releases `.exe`/`.msi` installers remain unsigned for Authenticode.**

- **Recommended (Microsoft-signed, zero SmartScreen warning):** Install KalderaShield from the **[Microsoft Store](https://apps.microsoft.com/detail/9P5HS0KS6JXH)** (`Store ID: 9P5HS0KS6JXH`, `PackageFamilyName: KalderaShield.KalderaShield`). Microsoft Store signs the certified MSIX package with Microsoft's Store code-signing infrastructure and delivers automatic updates without Windows SmartScreen prompts.
- **Direct GitHub Releases installers (Authenticode-unsigned):** On **2026-12-14**, SignPath Foundation reviewed KalderaShield's open-source code-signing application and deferred approval solely due to current public visibility thresholds (stars, forks, external contributors, and independent community references), inviting reapplication once adoption grows. Until a Windows Authenticode certificate is granted for GitHub Releases, direct `.exe` and `.msi` installers continue to ship with `SHA256SUMS.txt`, Tauri `.sig`, Sigstore Cosign `.sigstore.json`, and NIST FIPS 204 ML-DSA-65 `.pqsig` signatures.

Nothing in this section should be read as a claim that any direct GitHub Releases Windows `.exe` or `.msi` artifact is currently Authenticode-signed. Only the Microsoft Store MSIX package carries a Microsoft code signature; direct GitHub installers remain unsigned for Authenticode.

### What will be signed

- `KalderaShield-<version>-windows-x64-setup.exe` — the NSIS installer
- `KalderaShield-<version>-windows-x64.msi` — the MSI package for managed deployment
- `KalderaShield-<version>-windows-x64-portable.exe` — the portable executable
- Embedded `kalderashield.exe` application binary inside the installers above

All binaries are built from this repository on GitHub Actions and published on the
[releases page](https://github.com/hafgit99/kalderashield/releases). Artifacts
not built from this repository are not signed with this project's certificate,
and no third-party binary is re-signed under it.

### Key custody

The private key is generated and stored on SignPath's HSM. This project never
holds it, never exports it, and never transmits it to a build runner or a
developer machine. Signing happens on SignPath's side, in response to a
signature request that this repository's CI submits and a human approves. A
build runner therefore cannot be coerced into signing anything: it can only ask.

### Build and approval chain

1. A version tag is pushed to this repository.
2. GitHub Actions builds the Windows artifacts on a GitHub-hosted runner. The
   workflows are public, their third-party actions are pinned by commit SHA, and
   their token permissions are read-only.
3. The build uploads the artifacts to SignPath and raises a signature request.
   It does not sign.
4. An Approver (below) reviews the request and approves or rejects it.
5. SignPath signs the artifact with the Foundation certificate and returns it.
6. The signed artifact is published to the release together with
   `SHA256SUMS.txt`.

Every release requires manual approval. There is no unattended signing path and
none will be added: SignPath's certificate carries SignPath's name, so an
approval that nobody made would be a misrepresentation rather than a
convenience.

### What SignPath's signature does and does not mean

A valid SignPath Foundation signature means the binary is a verifiable,
automated build of the source code in this repository at the commit the release
names. It does not mean the software has been audited, and it is not a
security endorsement of the application. This project publishes a threat model
and quality-gate documentation, but has no completed independent third-party
security audit. See [Security Review Status](docs/SECURITY_REVIEW_STATUS_2026.md)
for what that document does and does not claim.

## Desktop auto-updater (Tauri updater / minisign)

This is a separate trust chain from everything above, and it is the one most
likely to be assumed covered when it is not. Authenticode, GPG and the Android
keystore all sign the artifact **file**. The updater signs a **manifest**, and
that manifest is what a shipped client fetches and acts on without asking.

### What the manifest is and where it comes from

The Tauri updater reads `latest.json` from the release endpoint declared in
`src-tauri/tauri.conf.json`:

```
https://github.com/hafgit99/kalderashield/releases/latest/download/latest.json
```

`latest.json` lists each artifact with its platform, version, SHA-256 and URL,
and carries a `signature` field. That signature is **minisign** over the
canonical JSON body, produced by the same build that produced the artifact —
`scripts/generate-updater-manifest.cjs` reads the `.sig` files the Tauri CLI
writes and refuses to publish if no artifact carries a valid one. The manifest
and every `latest.json.sigstore.json` beside it are uploaded to the release, and
the mirror step copies the same two files.

### Key custody — weaker than the Windows section, and stated as such

| | Windows (SignPath) | Updater (minisign) |
|---|---|---|
| Private key location | SignPath's HSM | GitHub Actions repository secret |
| Does this project hold it | No | No, directly — but see below |
| A build runner can be made to sign | Only by asking, then a human approves | Yes, by asking. Nothing else stands between it and a signature |
| Revocable | Yes, by SignPath | Only by shipping a new application |

`TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` are stored
as GitHub Actions secrets and are exposed to the desktop build step
(`_reusable-desktop-build.yml`). GitHub encrypts secrets at rest and masks them
in logs, but a workflow with the secret in its environment **can exfiltrate
it**, and unlike SignPath there is no human approval step between "the runner
asks" and "the signature exists".

The mitigating property, and it is a real one: the client does not trust a
signature, it trusts a **pinned public key**. That key is compiled into every
shipped binary as `plugins.updater.pubkey`. An attacker who obtains the private
key cannot use it against an already-installed client, because those clients
verify against the key already inside them. They can publish a manifest that
newly-updated clients would accept, and any client still on the old key will
reject it. Rotating the key therefore requires releasing a new application
version, which is why the response to a suspected compromise is "ship a release
that pins a new key", and why that path needs to be known before it is needed.

```
untrusted comment: minisign public key: 5ADF998A224AF97D
RWR9+UoiipnfWrnQGHCwhio0FBecAKJe6EEAPgdgMNpOWBTVAprmShEN
```

### Key generation, custody and recovery — the gap

The following are **not recorded anywhere else**, and are called out here
rather than left implied:

- **How the key was generated.** Not recorded. Tauri's documented route is
  `npm run tauri signer generate -w ~/.tauri/myapp.key`, which prompts for a
  password; a key produced any other way may differ in entropy source.
- **Where the encrypted private key is backed up, and whether that backup has
  been tested.** Not recorded.
- **Who besides the repository owner can restore it.** Not recorded, and the
  honest answer today is "nobody", which is the same single-person exposure
  already stated in the Team roles section.
- **What happens on suspected compromise.** Not recorded as a procedure.

These are the items to fill in, and they are filled in by the person who holds
the key rather than by anyone reading this document.

### What happens without the key

Fail-closed, in code rather than in policy. `scripts/desktop-release-gate.cjs`
and `scripts/local-release.cjs` both pass
`bundle.createUpdaterArtifacts: false` when `TAURI_SIGNING_PRIVATE_KEY` is
absent, so a build without the key produces **no updater bundles and no
manifest** rather than an unsigned one. `build-windows-unsigned.yml` relies on
this and states so. A release therefore cannot ship an updater manifest that
nothing signed.

### What a valid updater signature does and does not mean

It means the manifest was produced by a build that held the signing key, and
that the artifacts it names are the ones this project published. It does not
mean the software has been audited, and it is not a security endorsement. See
[Security Review Status](docs/SECURITY_REVIEW_STATUS_2026.md), which says the
same thing for the other signature types.

## Team roles

KalderaShield is maintained by a single person. That is stated here rather than
presented as a team, because the roles below are the ones SignPath requires and
a single maintainer can only honestly fill them alone. A second Approver is
intended; until one exists, the separation between "the person who writes the
code" and "the person who approves the signature" does not exist, and this
project will say so if asked.

All accounts with write access to this repository use multi-factor
authentication.

### Authors

People who may modify the source code without additional review:

- `hafgit99` — <https://github.com/hafgit99>

This is the only account with write access. The repository is owned by a
personal account rather than an organisation, so the write path is a single
identity with MFA on it.

### Reviewers

Every change proposed by someone who is not a committer is reviewed by a team
member before merge:

- `hafgit99`

There are no non-committer contributors at present, so this role is currently
vacant in practice rather than merely thin.

### Approvers

Each signature request must be approved before the artifact is signed:

- `hafgit99`

**Known gap:** with one person holding all three roles, the person who writes
the code also approves its signature. SignPath's model assumes an Approver is
"trusted by the entire team", which presumes more than one team member. Adding a
second Approver is the one remaining structural item on the application, and it
is named as such rather than left to be discovered during review. A reviewer who
considers this disqualifying should say so now rather than after approval.

## Privacy policy

<https://kalderashield.com/privacy.html>

In the terms SignPath asks for: **this program will not transfer any information
to other networked systems unless specifically requested by the user or the
person installing or operating it.**

KalderaShield is an offline-first, zero-knowledge password manager. Vault
contents are encrypted on the device with keys derived from the master password
and are never transmitted. There is no account, no sync service, no telemetry and
no analytics.

The application does not have unrestricted network access to begin with. An
air-gap policy wraps `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` and
`navigator.sendBeacon` (`src/lib/airgapNetworkPolicy.ts`) and allows a request
only to the app's own origin, to a sync server the user has configured
themselves, and to one further origin described below. WebRTC is blocked
entirely. There is exactly one exception, and it is opt-in:

**Breach checking (optional, off by default).** The Security Audit screen can
ask Have I Been Pwned whether a password appears in a known breach corpus. It
uses the k-anonymity range API: the app sends the first five hex characters of
the SHA-1 digest of the password and nothing else, and requests response
padding so the answer's size cannot be correlated back to the query. No
password, and no material derived from it beyond that five-character prefix,
reaches the third party or this project.

This check is **off unless the user turns it on**. That is a change, not a
description of an accident: it used to be on by default, which meant opening
the Security Audit screen contacted a third-party server for every password in
the vault, and the privacy policy did not mention it. Both the default and the
policy text were corrected together — the policy is only worth publishing if it
is true, and a certificate issuer reads it closely.

Third-party components whose behaviour affects users are covered by
[License-3rd-PARTY.md](LICENSE-3RD-PARTY.md) and by the privacy policy, which
names the hosting provider's access logs and the browser-extension stores as the
only third parties a user interacts with.

## macOS

Full macOS code signing and notarization require an Apple Developer ID
certificate and Apple Developer Program membership, which has not yet been
obtained. Beginning with `v7.2.5`, an Intel (`x86_64`) DMG
(`KalderaShield_7.2.5_x64.dmg`, requiring Rosetta 2 on Apple Silicon M1–M4
Macs) is published on GitHub Releases with an **ad-hoc (local) signature** and
**without Apple notarization**, accompanied by:

- `SHA256SUMS-MacOs.txt` — SHA-256 digest for integrity verification
- `USAGE-MacOs.txt` — English installation and Gatekeeper guide
- `KULLANIM-MacOs.txt` — Turkish installation and Gatekeeper guide

On first launch macOS Gatekeeper displays a "developer cannot be verified"
warning (expected for ad-hoc builds), and automatic update signing is not
enabled on macOS. No platform is described as Developer-ID-signed or notarized
until it actually is.

## Linux

Linux artifacts (`.deb`, `.rpm`, `.AppImage`) are published with detached
signatures and supply-chain attestations:

- `.deb`, `.rpm`, and `.AppImage` — Tauri minisign signatures (`.sig`),
  Sigstore Cosign keyless signatures (`.sigstore.json`), and NIST FIPS 204
  ML-DSA-65 post-quantum signatures (`.pqsig`)
- CycloneDX SBOMs, `SHA256SUMS.txt`, and browser-extension packages — Sigstore
  keyless signatures (`.sigstore.json`) and ML-DSA-65 signatures (`.pqsig`)

Verification instructions and public keys are published on
<https://kalderashield.com/guvenlik/>.

## Android

Android release APKs are signed with a release keystore held in GitHub Actions
secrets. The keystore password and key password are distinct. Android signing is
separate from Authenticode and is unaffected by anything on this page.

## Current status

| Platform | Published | Signed | By whom |
| --- | --- | --- | --- |
| Linux | Yes | Yes | Tauri minisign + Sigstore Cosign + ML-DSA-65 |
| Android | Yes | Yes | Release keystore + Sigstore Cosign + ML-DSA-65 |
| Browser extension | Yes | Yes | Chrome Web Store & Mozilla Add-ons (AMO) store signatures + Cosign/ML-DSA-65 |
| Desktop auto-updater manifest | Yes | Yes | Tauri minisign + Sigstore Cosign + ML-DSA-65 |
| Windows (Microsoft Store) | Yes | **Yes** | Microsoft Store certification & code signing (<https://apps.microsoft.com/detail/9P5HS0KS6JXH>) |
| Windows (GitHub direct `.exe`/`.msi`) | Yes (`latest`) | **No (Authenticode)** | Unsigned for Authenticode under explicit `ALLOW_UNSIGNED_PLATFORMS` opt-in; SHA-256 + Cosign + ML-DSA-65 published |
| macOS (Intel `x86_64` DMG, Rosetta 2 on M1–M4) | Yes (`v7.2.5`) | **No (ad-hoc only)** | Ad-hoc local signature, **not notarized**; verify with `SHA256SUMS-MacOs.txt` (Apple Developer ID not yet issued) |

Windows installers (`KalderaShield-<version>-windows-x64-setup.exe`,
`KalderaShield-<version>-windows-x64.msi`, and
`KalderaShield-<version>-windows-x64-portable.exe`) are currently built by
GitHub Actions (`release-desktop.yml`) and published in `latest` **without an
Authenticode signature** solely because the repository variable
`ALLOW_UNSIGNED_PLATFORMS` explicitly permits `windows` while no Authenticode
certificate is configured. Every Windows artifact is still published with
`SHA256SUMS.txt`, Tauri `.sig`, Sigstore Cosign `.sigstore.json`, and
NIST FIPS 204 ML-DSA-65 `.pqsig` verification files, and users are explicitly
warned about Windows SmartScreen on the home page, download page, and README.

When SignPath Foundation approves the application and HSM signing is integrated
into `release-desktop.yml`, `ALLOW_UNSIGNED_PLATFORMS` will be cleared for
Windows so that the fail-closed signing gate (`npm run security:release-signing`)
blocks any future unsigned Windows release automatically. See
[Code Signing & Artifact Signing Guide](docs/CODE_SIGNING_GUIDE_2026.md) for the
full signing architecture.

## Reporting a problem

If you believe an artifact signed with a SignPath Foundation certificate
violates this policy, report it to
[support@signpath.io](mailto:support@signpath.io) with the artifact's hash and
the reason. For anything else about these artifacts, use
[admin@kalderashield.com](mailto:admin@kalderashield.com); the disclosure
process is in [SECURITY.md](SECURITY.md).
