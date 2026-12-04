//! In-app NIST FIPS 204 (`ML-DSA-65`) hybrid Post-Quantum release & update
//! signature verifier.
//!
//! Works alongside Tauri's classical `Ed25519` Minisign updater verification
//! (`tauri.conf.json`) and Cosign Sigstore bundles:
//!   - The release public key is compiled into the binary at build time from
//!     `src-tauri/pq-release-pubkey.txt` via `include_str!`.
//!   - While `pq-release-pubkey.txt` contains only comments (unpinned
//!     transitional state), `enforced` is `false` so existing update channels
//!     continue operating normally.
//!   - Once a 1,952-byte FIPS 204 `ML-DSA-65` public key is pinned in
//!     `src-tauri/pq-release-pubkey.txt`, verification becomes **mandatory
//!     (fail-closed)**: both desktop (`latest.json.pqsig`) and Android
//!     (`android-latest.json.pqsig`) updates must pass `ML-DSA-65` verification
//!     over our `X25519MLKEM768` PQ TLS channel before proceeding.

use kalderashield_pq_sig::{parse_pubkey_file_contents, verify_payload, PQ_SIG_ALGORITHM};
use serde::Serialize;
use std::time::Duration;

const PINNED_PQ_PUBKEY_RAW: &str = include_str!("../pq-release-pubkey.txt");

const DESKTOP_MANIFEST_URL: &str =
    "https://github.com/hafgit99/kalderashield/releases/latest/download/latest.json";
const DESKTOP_MANIFEST_PQSIG_URL: &str =
    "https://github.com/hafgit99/kalderashield/releases/latest/download/latest.json.pqsig";

const REQUEST_TIMEOUT: Duration = Duration::from_secs(10);
const MAX_MANIFEST_BYTES: usize = 256 * 1024;
const MAX_PQSIG_BYTES: usize = 64 * 1024;
const MAX_REDIRECTS: usize = 5;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PqVerifyOutcome {
    pub enforced: bool,
    pub verified: bool,
    pub algorithm: &'static str,
}

/// Returns the compiled-in pinned base64 `ML-DSA-65` public key, or `Ok(None)`
/// if `src-tauri/pq-release-pubkey.txt` is still in its unpinned transitional state.
pub fn pinned_release_pubkey() -> Result<Option<String>, String> {
    parse_pubkey_file_contents(PINNED_PQ_PUBKEY_RAW)
}

/// Verifies `payload` against `envelope_json` using the compiled-in pinned
/// `ML-DSA-65` release public key.
///
/// - If a key is pinned: returns `Ok(enforced=true, verified=true)` on match,
///   or `Err(...)` (fail-closed) on any mismatch or malformed envelope.
/// - If no key is pinned yet: returns `Ok(enforced=false, verified=false)`.
pub fn verify_with_pinned_key(
    payload: &[u8],
    envelope_json: &str,
) -> Result<PqVerifyOutcome, String> {
    match pinned_release_pubkey()? {
        Some(pubkey) => {
            verify_payload(&pubkey, payload, envelope_json)?;
            Ok(PqVerifyOutcome {
                enforced: true,
                verified: true,
                algorithm: PQ_SIG_ALGORITHM,
            })
        }
        None => Ok(PqVerifyOutcome {
            enforced: false,
            verified: false,
            algorithm: PQ_SIG_ALGORITHM,
        }),
    }
}

fn is_release_host(url: &reqwest::Url) -> bool {
    if url.scheme() != "https" {
        return false;
    }
    match url.host_str() {
        Some("github.com") => true,
        Some(host) => host.ends_with(".githubusercontent.com"),
        None => false,
    }
}

fn release_http_client(context: &str) -> Result<reqwest::Client, String> {
    let redirect_policy = reqwest::redirect::Policy::custom(|attempt| {
        if attempt.previous().len() > MAX_REDIRECTS {
            return attempt.error("too many redirects");
        }
        if !is_release_host(attempt.url()) {
            return attempt.error("refusing to follow a redirect outside release hosts");
        }
        attempt.follow()
    });

    reqwest::Client::builder()
        .user_agent(concat!("KalderaShield/", env!("CARGO_PKG_VERSION")))
        .timeout(REQUEST_TIMEOUT)
        .redirect(redirect_policy)
        .use_preconfigured_tls(crate::pq_tls::build_client_config(context)?)
        .build()
        .map_err(|error| format!("failed to build {context} HTTP client: {error}"))
}

async fn fetch_bounded_utf8(
    client: &reqwest::Client,
    url: &str,
    max_bytes: usize,
    label: &str,
) -> Result<String, String> {
    let response = client
        .get(url)
        .send()
        .await
        .map_err(|error| format!("{label} request failed: {error}"))?;

    let status = response.status();
    if !status.is_success() {
        return Err(format!("{label} request failed with HTTP {status}."));
    }

    if response
        .content_length()
        .is_some_and(|length| length > max_bytes as u64)
    {
        return Err(format!("{label} is larger than expected."));
    }

    let body = response
        .bytes()
        .await
        .map_err(|error| format!("failed to read {label}: {error}"))?;

    if body.len() > max_bytes {
        return Err(format!("{label} is larger than expected."));
    }

    String::from_utf8(body.into()).map_err(|_| format!("{label} is not valid UTF-8."))
}

/// Fetches a release `.pqsig` file over hybrid PQ TLS and verifies `payload`
/// against `pubkey_b64`. Shared by both desktop and Android update verification.
pub async fn fetch_and_verify_release_pqsig(
    pqsig_url: &str,
    payload: &[u8],
    pubkey_b64: &str,
    context: &str,
) -> Result<(), String> {
    let client = release_http_client(context)?;
    let envelope_json =
        fetch_bounded_utf8(&client, pqsig_url, MAX_PQSIG_BYTES, "PQ signature").await?;
    verify_payload(pubkey_b64, payload, &envelope_json)
}

/// Verifies the published desktop updater manifest (`latest.json`) against its
/// companion `latest.json.pqsig` using the compiled-in `ML-DSA-65` public key.
///
/// Called right before `downloadAndInstall` in `src/lib/updater.ts` so desktop
/// updates enforce hybrid verification (`ML-DSA-65` AND Tauri Minisign `Ed25519`)
/// as soon as `src-tauri/pq-release-pubkey.txt` is pinned.
#[tauri::command]
pub async fn verify_desktop_update_pq_signature() -> Result<PqVerifyOutcome, String> {
    let Some(pubkey) = pinned_release_pubkey()? else {
        return Ok(PqVerifyOutcome {
            enforced: false,
            verified: false,
            algorithm: PQ_SIG_ALGORITHM,
        });
    };

    let client = release_http_client("desktop PQ update")?;
    let manifest = fetch_bounded_utf8(
        &client,
        DESKTOP_MANIFEST_URL,
        MAX_MANIFEST_BYTES,
        "desktop update manifest",
    )
    .await?;
    let pqsig = fetch_bounded_utf8(
        &client,
        DESKTOP_MANIFEST_PQSIG_URL,
        MAX_PQSIG_BYTES,
        "desktop update PQ signature",
    )
    .await?;

    verify_payload(&pubkey, manifest.as_bytes(), &pqsig)?;
    Ok(PqVerifyOutcome {
        enforced: true,
        verified: true,
        algorithm: PQ_SIG_ALGORITHM,
    })
}

/// Verifies an arbitrary release payload text against its `.pqsig` JSON envelope
/// using the compiled-in pinned `ML-DSA-65` public key.
#[tauri::command]
pub fn verify_pq_release_signature(
    payload_text: String,
    pqsig_json: String,
) -> Result<PqVerifyOutcome, String> {
    verify_with_pinned_key(payload_text.as_bytes(), &pqsig_json)
}

#[cfg(test)]
mod tests {
    use super::*;
    use kalderashield_pq_sig::{generate_keypair, serialize_envelope, sign_payload};

    #[test]
    fn compiled_pq_pubkey_file_is_valid() {
        // Pinned 1,952-byte NIST FIPS 204 ML-DSA-65 release verifying key must
        // decode cleanly and remain non-empty.
        let key = pinned_release_pubkey()
            .expect("src-tauri/pq-release-pubkey.txt must decode as a valid ML-DSA-65 public key");
        assert!(
            key.is_some(),
            "src-tauri/pq-release-pubkey.txt must pin a non-empty ML-DSA-65 public key"
        );
    }

    #[test]
    fn verifies_valid_ml_dsa_65_signature_and_rejects_tampering() {
        let kp = generate_keypair().expect("ML-DSA-65 keygen");
        let manifest = br#"{"version":"7.1.9","notes":"PQ hybrid release"}"#;
        let env = sign_payload(&kp.seed_b64, manifest).expect("sign manifest");
        let json = serialize_envelope(&env).expect("serialize");

        assert!(verify_payload(&kp.pubkey_b64, manifest, &json).is_ok());
        assert!(verify_payload(
            &kp.pubkey_b64,
            br#"{"version":"7.1.9","notes":"evil"}"#,
            &json
        )
        .is_err());
    }

    #[test]
    fn release_host_guard_restricts_pqsig_fetches_to_github() {
        let ok1 = reqwest::Url::parse(DESKTOP_MANIFEST_PQSIG_URL).expect("valid URL");
        let ok2 =
            reqwest::Url::parse("https://release-assets.githubusercontent.com/latest.json.pqsig")
                .expect("valid URL");
        let bad = reqwest::Url::parse("https://evil.example.com/latest.json.pqsig").expect("url");
        let http = reqwest::Url::parse("http://github.com/latest.json.pqsig").expect("url");

        assert!(is_release_host(&ok1));
        assert!(is_release_host(&ok2));
        assert!(!is_release_host(&bad));
        assert!(!is_release_host(&http));
    }
}
