//! KalderaShield NIST FIPS 204 (ML-DSA-65) Post-Quantum Release Signing & Verification.
//!
//! Provides pure-Rust, zero-C-dependency FIPS 204 `ML-DSA-65` (NIST PQ Security
//! Category 3, 192-bit equivalent) signatures used as a **hybrid second signature**
//! alongside classical `Ed25519` (Tauri Minisign) and `ECDSA P-256` (Cosign/Sigstore).
//!
//! # Envelope Format (`.pqsig`)
//! ```json
//! {
//!   "version": 1,
//!   "algorithm": "ML-DSA-65",
//!   "context": "kalderashield-release-v1",
//!   "sha256": "<lowercase-64-hex>",
//!   "signature": "<base64-of-3309-byte-FIPS204-signature>"
//! }
//! ```
//!
//! # Domain Separation
//! Signatures are computed over the exact raw payload bytes with NIST FIPS 204
//! Section 5.2 explicit context string `b"kalderashield-release-v1"`, preventing
//! cross-protocol signature replay. The envelope also carries the payload's
//! `SHA-256` hex digest for fast mismatch detection and human auditability.

use base64::Engine;
use ml_dsa::{EncodedVerifyingKey, Keypair, MlDsa65, Seed, Signature, SigningKey, VerifyingKey};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fmt::Write as _;
use zeroize::Zeroize;

pub const PQ_SIG_ENVELOPE_VERSION: u8 = 1;
pub const PQ_SIG_ALGORITHM: &str = "ML-DSA-65";
pub const PQ_SIG_CONTEXT: &str = "kalderashield-release-v1";
pub const ML_DSA_65_SEED_LEN: usize = 32;
pub const ML_DSA_65_PUBKEY_LEN: usize = 1952;
pub const ML_DSA_65_SIG_LEN: usize = 3309;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct PqSignatureEnvelope {
    pub version: u8,
    pub algorithm: String,
    pub context: String,
    pub sha256: String,
    pub signature: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GeneratedKeypair {
    /// Base64-encoded 32-byte FIPS 204 seed (store ONLY in GitHub Actions Secrets).
    pub seed_b64: String,
    /// Base64-encoded 1,952-byte FIPS 204 ML-DSA-65 verifying key (pin in repo).
    pub pubkey_b64: String,
}

impl Drop for GeneratedKeypair {
    fn drop(&mut self) {
        self.seed_b64.zeroize();
    }
}

/// Computes lowercase hex SHA-256 digest of `payload`.
pub fn sha256_hex(payload: &[u8]) -> String {
    let digest = Sha256::digest(payload);
    let mut out = String::with_capacity(64);
    for b in digest {
        let _ = write!(out, "{b:02x}");
    }
    out
}

/// Parses a `pq-release-pubkey.txt` text file, ignoring empty lines and `#`
/// comment lines. Returns `Ok(None)` when the file contains no pinned key yet
/// (transitional state), `Ok(Some(pubkey_b64))` when a single key is present,
/// or `Err` if multiple non-comment lines exist or the key fails validation.
pub fn parse_pubkey_file_contents(contents: &str) -> Result<Option<String>, String> {
    let mut keys = contents
        .lines()
        .map(str::trim)
        .filter(|line| !line.is_empty() && !line.starts_with('#'));

    let Some(first) = keys.next() else {
        return Ok(None);
    };
    if keys.next().is_some() {
        return Err(
            "pq-release-pubkey file must contain at most one base64 public key".to_string(),
        );
    }
    decode_verifying_key(first)?;
    Ok(Some(first.to_string()))
}

fn decode_seed(seed_b64: &str) -> Result<Seed, String> {
    let mut raw = base64::engine::general_purpose::STANDARD
        .decode(seed_b64.trim())
        .map_err(|_| "invalid base64 in ML-DSA-65 signing seed".to_string())?;
    if raw.len() != ML_DSA_65_SEED_LEN {
        raw.zeroize();
        return Err(format!(
            "invalid ML-DSA-65 seed length (expected {ML_DSA_65_SEED_LEN} bytes)"
        ));
    }
    let mut arr = [0u8; ML_DSA_65_SEED_LEN];
    arr.copy_from_slice(&raw);
    raw.zeroize();
    let seed = Seed::from(arr);
    arr.zeroize();
    Ok(seed)
}

fn decode_verifying_key(pubkey_b64: &str) -> Result<VerifyingKey<MlDsa65>, String> {
    let raw = base64::engine::general_purpose::STANDARD
        .decode(pubkey_b64.trim())
        .map_err(|_| "invalid base64 in ML-DSA-65 public key".to_string())?;
    if raw.len() != ML_DSA_65_PUBKEY_LEN {
        return Err(format!(
            "invalid ML-DSA-65 public key length: got {}, expected {ML_DSA_65_PUBKEY_LEN}",
            raw.len()
        ));
    }
    let enc = EncodedVerifyingKey::<MlDsa65>::try_from(raw.as_slice())
        .map_err(|_| "invalid ML-DSA-65 encoded verifying key".to_string())?;
    Ok(VerifyingKey::<MlDsa65>::decode(&enc))
}

/// Generates a fresh FIPS 204 `ML-DSA-65` keypair from OS CSPRNG (`getrandom`).
pub fn generate_keypair() -> Result<GeneratedKeypair, String> {
    let mut raw_seed = [0u8; ML_DSA_65_SEED_LEN];
    getrandom::fill(&mut raw_seed).map_err(|e| format!("CSPRNG failure: {e}"))?;
    let seed = Seed::from(raw_seed);
    let seed_b64 = base64::engine::general_purpose::STANDARD.encode(raw_seed);
    raw_seed.zeroize();

    let sk = SigningKey::<MlDsa65>::from_seed(&seed);
    let vk_bytes = sk.verifying_key().encode();
    let pubkey_b64 = base64::engine::general_purpose::STANDARD.encode(vk_bytes.as_slice());

    Ok(GeneratedKeypair {
        seed_b64,
        pubkey_b64,
    })
}

/// Derives the base64 `ML-DSA-65` public key from a base64 32-byte seed.
pub fn derive_pubkey_from_seed(seed_b64: &str) -> Result<String, String> {
    let seed = decode_seed(seed_b64)?;
    let sk = SigningKey::<MlDsa65>::from_seed(&seed);
    let vk_bytes = sk.verifying_key().encode();
    Ok(base64::engine::general_purpose::STANDARD.encode(vk_bytes.as_slice()))
}

/// Signs `payload` deterministically with NIST FIPS 204 `ML-DSA-65` under
/// explicit domain context [`PQ_SIG_CONTEXT`] and returns a `.pqsig` envelope.
pub fn sign_payload(seed_b64: &str, payload: &[u8]) -> Result<PqSignatureEnvelope, String> {
    let seed = decode_seed(seed_b64)?;
    let sk = SigningKey::<MlDsa65>::from_seed(&seed);
    let sig = sk
        .expanded_key()
        .sign_deterministic(payload, PQ_SIG_CONTEXT.as_bytes())
        .map_err(|_| "ML-DSA-65 signing failed".to_string())?;
    let sig_bytes = sig.encode();
    debug_assert_eq!(sig_bytes.len(), ML_DSA_65_SIG_LEN);

    Ok(PqSignatureEnvelope {
        version: PQ_SIG_ENVELOPE_VERSION,
        algorithm: PQ_SIG_ALGORITHM.to_string(),
        context: PQ_SIG_CONTEXT.to_string(),
        sha256: sha256_hex(payload),
        signature: base64::engine::general_purpose::STANDARD.encode(sig_bytes.as_slice()),
    })
}

/// Serializes a [`PqSignatureEnvelope`] to pretty-printed JSON.
pub fn serialize_envelope(envelope: &PqSignatureEnvelope) -> Result<String, String> {
    let mut json = serde_json::to_string_pretty(envelope)
        .map_err(|e| format!("failed to serialize pqsig envelope: {e}"))?;
    json.push('\n');
    Ok(json)
}

/// Verifies `payload` against a `.pqsig` JSON envelope using the base64
/// `ML-DSA-65` verifying key `pubkey_b64`. Fail-closed on every error path.
pub fn verify_payload(pubkey_b64: &str, payload: &[u8], envelope_json: &str) -> Result<(), String> {
    let envelope: PqSignatureEnvelope = serde_json::from_str(envelope_json)
        .map_err(|e| format!("invalid pqsig JSON envelope: {e}"))?;

    if envelope.version != PQ_SIG_ENVELOPE_VERSION {
        return Err(format!(
            "unsupported pqsig envelope version: {}",
            envelope.version
        ));
    }
    if envelope.algorithm != PQ_SIG_ALGORITHM {
        return Err(format!(
            "unsupported pqsig algorithm: {} (expected {PQ_SIG_ALGORITHM})",
            envelope.algorithm
        ));
    }
    if envelope.context != PQ_SIG_CONTEXT {
        return Err(format!(
            "unexpected pqsig domain context: {} (expected {PQ_SIG_CONTEXT})",
            envelope.context
        ));
    }

    let actual_sha256 = sha256_hex(payload);
    if !envelope.sha256.eq_ignore_ascii_case(&actual_sha256) {
        return Err("payload SHA-256 does not match pqsig envelope digest".to_string());
    }

    let vk = decode_verifying_key(pubkey_b64)?;
    let sig_raw = base64::engine::general_purpose::STANDARD
        .decode(envelope.signature.trim())
        .map_err(|_| "invalid base64 in ML-DSA-65 signature".to_string())?;
    if sig_raw.len() != ML_DSA_65_SIG_LEN {
        return Err(format!(
            "invalid ML-DSA-65 signature length: got {}, expected {ML_DSA_65_SIG_LEN}",
            sig_raw.len()
        ));
    }

    let sig = Signature::<MlDsa65>::try_from(sig_raw.as_slice())
        .map_err(|_| "malformed ML-DSA-65 signature encoding".to_string())?;

    if !vk.verify_with_context(payload, PQ_SIG_CONTEXT.as_bytes(), &sig) {
        return Err("ML-DSA-65 signature verification failed".to_string());
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keygen_sign_and_verify_roundtrip_matches_fips204_sizes() {
        let kp = generate_keypair().expect("ML-DSA-65 keygen must succeed");
        let seed_raw = base64::engine::general_purpose::STANDARD
            .decode(&kp.seed_b64)
            .expect("valid base64 seed");
        let pub_raw = base64::engine::general_purpose::STANDARD
            .decode(&kp.pubkey_b64)
            .expect("valid base64 pubkey");
        assert_eq!(seed_raw.len(), ML_DSA_65_SEED_LEN);
        assert_eq!(pub_raw.len(), ML_DSA_65_PUBKEY_LEN);
        assert_eq!(
            derive_pubkey_from_seed(&kp.seed_b64).expect("derive pubkey"),
            kp.pubkey_b64
        );

        let payload = b"KalderaShield release manifest v7.1.9\n";
        let envelope = sign_payload(&kp.seed_b64, payload).expect("signing must succeed");
        assert_eq!(envelope.version, PQ_SIG_ENVELOPE_VERSION);
        assert_eq!(envelope.algorithm, PQ_SIG_ALGORITHM);
        assert_eq!(envelope.context, PQ_SIG_CONTEXT);
        assert_eq!(envelope.sha256, sha256_hex(payload));

        let sig_raw = base64::engine::general_purpose::STANDARD
            .decode(&envelope.signature)
            .expect("valid base64 signature");
        assert_eq!(sig_raw.len(), ML_DSA_65_SIG_LEN);

        let json = serialize_envelope(&envelope).expect("serialize envelope");
        assert!(verify_payload(&kp.pubkey_b64, payload, &json).is_ok());
    }

    #[test]
    fn signing_is_deterministic_for_same_seed_and_payload() {
        let kp = generate_keypair().expect("keygen");
        let payload = b"reproducible-release-checksums";
        let env1 = sign_payload(&kp.seed_b64, payload).expect("sign 1");
        let env2 = sign_payload(&kp.seed_b64, payload).expect("sign 2");
        assert_eq!(env1, env2);
    }

    #[test]
    fn rejects_tampered_payload_wrong_key_and_corrupted_signature() {
        let kp1 = generate_keypair().expect("keygen 1");
        let kp2 = generate_keypair().expect("keygen 2");
        let payload = b"authentic-manifest-bytes";
        let env = sign_payload(&kp1.seed_b64, payload).expect("sign");
        let json = serialize_envelope(&env).expect("serialize");

        // 1. Tampered payload
        assert!(verify_payload(&kp1.pubkey_b64, b"tampered-manifest-bytes", &json).is_err());

        // 2. Wrong public key
        assert!(verify_payload(&kp2.pubkey_b64, payload, &json).is_err());

        // 3. Bit-flipped signature
        let mut sig_bytes = base64::engine::general_purpose::STANDARD
            .decode(&env.signature)
            .expect("decode sig");
        sig_bytes[17] ^= 0x01;
        let mut bad_env = env.clone();
        bad_env.signature = base64::engine::general_purpose::STANDARD.encode(&sig_bytes);
        let bad_json = serialize_envelope(&bad_env).expect("serialize");
        assert!(verify_payload(&kp1.pubkey_b64, payload, &bad_json).is_err());

        // 4. Wrong context / algorithm / version
        let mut bad_ctx = env.clone();
        bad_ctx.context = "other-context".to_string();
        assert!(verify_payload(
            &kp1.pubkey_b64,
            payload,
            &serialize_envelope(&bad_ctx).expect("serialize")
        )
        .is_err());

        let mut bad_alg = env.clone();
        bad_alg.algorithm = "Ed25519".to_string();
        assert!(verify_payload(
            &kp1.pubkey_b64,
            payload,
            &serialize_envelope(&bad_alg).expect("serialize")
        )
        .is_err());

        let mut bad_ver = env;
        bad_ver.version = 2;
        assert!(verify_payload(
            &kp1.pubkey_b64,
            payload,
            &serialize_envelope(&bad_ver).expect("serialize")
        )
        .is_err());
    }

    #[test]
    fn parses_pubkey_file_comments_empty_state_and_rejects_malformed() {
        assert_eq!(
            parse_pubkey_file_contents("# comment only\n\n# second line\n").expect("empty ok"),
            None
        );

        let kp = generate_keypair().expect("keygen");
        let file = format!("# header comment\n\n  {}  \n# trailing\n", kp.pubkey_b64);
        assert_eq!(
            parse_pubkey_file_contents(&file).expect("single key ok"),
            Some(kp.pubkey_b64.clone())
        );

        // Multiple keys rejected
        let dup = format!("{}\n{}\n", kp.pubkey_b64, kp.pubkey_b64);
        assert!(parse_pubkey_file_contents(&dup).is_err());

        // Short / invalid key rejected
        assert!(parse_pubkey_file_contents("not-a-valid-key").is_err());
    }
}
