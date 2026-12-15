//! Hybrid Post-Quantum TLS 1.3 cryptography provider (`X25519MLKEM768` and
//! `secp256r1MLKEM768`, RFC 10024 / NIST FIPS 203).
//!
//! # Architecture
//!
//! KalderaShield's Rust network clients (`sync_http`, `hibp`, `android_update`)
//! and desktop auto-updater (`tauri-plugin-updater`) all use `rustls 0.23`
//! backed by `ring`. Because `ring` does not implement ML-KEM, using
//! `rustls::crypto::ring::default_provider()` alone negotiates only classical
//! ECDHE (`X25519` / `P-256` / `P-384`), which is vulnerable to future
//! "Harvest Now, Decrypt Later" (HNDL) attacks on transport metadata and
//! authentication headers (e.g. WebDAV Basic Auth / S3 headers).
//!
//! Switching `rustls` to `aws-lc-rs` would pull a large C/C++/Assembly build
//! requiring CMake, NASM, and Android NDK cross-compilation across all 8
//! release targets (Windows, Linux, macOS universal, and 4 Android ABIs) as
//! well as introducing an `OpenSSL` license dependency.
//!
//! Instead, this module combines:
//!   - `ring`'s audited, constant-time classical ECDHE (`X25519`, `SECP256R1`),
//!   - RustCrypto's pure-Rust NIST FIPS 203 `ml-kem` (`MlKem768`, constant-time,
//!     `ZeroizeOnDrop`, `Apache-2.0 OR MIT`).
//!
//! Together these back `rustls::crypto::SupportedKxGroup` implementations for:
//!   1. **`X25519MLKEM768`** (`0x11EC`, preferred):
//!      `client_share = ek_mlkem768 (1184B) || pk_x25519 (32B)` = 1216B,
//!      `server_share = ct_mlkem768 (1088B) || pk_x25519 (32B)` = 1120B,
//!      `shared_secret = ss_mlkem768 (32B) || ss_x25519 (32B)` = 64B.
//!   2. **`secp256r1MLKEM768`** (`0x11EB`, secondary PQ fallback):
//!      `client_share = pk_p256 (65B) || ek_mlkem768 (1184B)` = 1249B,
//!      `server_share = pk_p256 (65B) || ct_mlkem768 (1088B)` = 1153B,
//!      `shared_secret = ss_p256 (32B) || ss_mlkem768 (32B)` = 64B.
//!
//! `ActiveHybridKx` implements `hybrid_component()` and
//! `complete_hybrid_component()`, so `rustls` piggybacks the classical
//! `X25519` share in the initial `ClientHello`. PQ-capable servers (Cloudflare
//! R2, GitHub, HIBP, AWS S3, modern nginx/Caddy) complete `X25519MLKEM768` in
//! 1-RTT, while classical-only servers (older self-hosted WebDAV/Nextcloud)
//! fall back seamlessly to `X25519` in 1-RTT with zero extra round trips.

use ml_kem::{
    Ciphertext, Decapsulate, DecapsulationKey768, Encapsulate, EncapsulationKey768, Kem, KeyExport,
    MlKem768, TryKeyInit,
};
use rustls::crypto::{
    ActiveKeyExchange, CompletedKeyExchange, CryptoProvider, SharedSecret, SupportedKxGroup,
};
use rustls::ffdhe_groups::FfdheGroup;
use rustls::{Error, NamedGroup, PeerMisbehaved, ProtocolVersion};
use std::sync::Arc;
use zeroize::Zeroize;

const INVALID_KEY_SHARE: Error = Error::PeerMisbehaved(PeerMisbehaved::InvalidKeyShare);

const X25519_SHARE_LEN: usize = 32;
const SECP256R1_SHARE_LEN: usize = 65;
const MLKEM768_ENCAP_KEY_LEN: usize = 1184;
const MLKEM768_CIPHERTEXT_LEN: usize = 1088;

/// Standalone FIPS 203 ML-KEM-768 component used inside the hybrid groups.
#[derive(Debug)]
struct MlKem768Kx;

static MLKEM768_KX: MlKem768Kx = MlKem768Kx;

impl SupportedKxGroup for MlKem768Kx {
    fn start(&self) -> Result<Box<dyn ActiveKeyExchange>, Error> {
        let (dk, ek) = MlKem768::generate_keypair();
        let encaps_key_bytes = ek.to_bytes().as_slice().to_vec();
        Ok(Box::new(ActiveMlKem768 {
            dk: Box::new(dk),
            encaps_key_bytes,
        }))
    }

    fn start_and_complete(&self, client_share: &[u8]) -> Result<CompletedKeyExchange, Error> {
        // `EncapsulationKey768::new_from_slice` checks exact 1184-byte length AND
        // validates FIPS 203 Section 7.2 encapsulation key modulus bounds (< q).
        let ek =
            EncapsulationKey768::new_from_slice(client_share).map_err(|_| INVALID_KEY_SHARE)?;
        let (ct, mut ss) = ek.encapsulate();
        let secret = SharedSecret::from(ss.as_slice());
        ss.zeroize();
        Ok(CompletedKeyExchange {
            group: NamedGroup::MLKEM768,
            pub_key: ct.as_slice().to_vec(),
            secret,
        })
    }

    fn ffdhe_group(&self) -> Option<FfdheGroup<'static>> {
        None
    }

    fn name(&self) -> NamedGroup {
        NamedGroup::MLKEM768
    }

    fn usable_for_version(&self, version: ProtocolVersion) -> bool {
        version == ProtocolVersion::TLSv1_3
    }
}

struct ActiveMlKem768 {
    /// Zeroized automatically on drop via `ml-kem`'s `zeroize` feature.
    dk: Box<DecapsulationKey768>,
    encaps_key_bytes: Vec<u8>,
}

impl ActiveKeyExchange for ActiveMlKem768 {
    fn complete(self: Box<Self>, peer_pub_key: &[u8]) -> Result<SharedSecret, Error> {
        if peer_pub_key.len() != MLKEM768_CIPHERTEXT_LEN {
            return Err(INVALID_KEY_SHARE);
        }
        let ct = Ciphertext::<MlKem768>::try_from(peer_pub_key).map_err(|_| INVALID_KEY_SHARE)?;
        let mut ss = self.dk.decapsulate(&ct);
        let secret = SharedSecret::from(ss.as_slice());
        ss.zeroize();
        Ok(secret)
    }

    fn pub_key(&self) -> &[u8] {
        &self.encaps_key_bytes
    }

    fn ffdhe_group(&self) -> Option<FfdheGroup<'static>> {
        None
    }

    fn group(&self) -> NamedGroup {
        NamedGroup::MLKEM768
    }
}

#[derive(Clone, Copy, Debug)]
struct HybridLayout {
    classical_share_len: usize,
    post_quantum_client_share_len: usize,
    post_quantum_server_share_len: usize,
    /// RFC 10024 ordering: `X25519MLKEM768` puts ML-KEM-768 first;
    /// `secp256r1MLKEM768` puts P-256 first.
    post_quantum_first: bool,
}

impl HybridLayout {
    fn split_client_share<'a>(&self, share: &'a [u8]) -> Option<(&'a [u8], &'a [u8])> {
        self.split(share, self.post_quantum_client_share_len)
    }

    fn split_server_share<'a>(&self, share: &'a [u8]) -> Option<(&'a [u8], &'a [u8])> {
        self.split(share, self.post_quantum_server_share_len)
    }

    fn split<'a>(&self, share: &'a [u8], pq_len: usize) -> Option<(&'a [u8], &'a [u8])> {
        if share.len() != self.classical_share_len + pq_len {
            return None;
        }
        Some(if self.post_quantum_first {
            share.split_at(pq_len)
        } else {
            let (classical, pq) = share.split_at(self.classical_share_len);
            (pq, classical)
        })
    }

    fn concat(&self, post_quantum: &[u8], classical: &[u8]) -> Vec<u8> {
        let mut out = Vec::with_capacity(post_quantum.len() + classical.len());
        if self.post_quantum_first {
            out.extend_from_slice(post_quantum);
            out.extend_from_slice(classical);
        } else {
            out.extend_from_slice(classical);
            out.extend_from_slice(post_quantum);
        }
        out
    }
}

#[derive(Debug)]
struct HybridKx {
    classical: &'static dyn SupportedKxGroup,
    post_quantum: &'static dyn SupportedKxGroup,
    name: NamedGroup,
    layout: HybridLayout,
}

/// RFC 10024 `X25519MLKEM768` (`0x11EC`): FIPS 203 ML-KEM-768 || X25519.
pub static X25519MLKEM768: &dyn SupportedKxGroup = &HybridKx {
    classical: rustls::crypto::ring::kx_group::X25519,
    post_quantum: &MLKEM768_KX,
    name: NamedGroup::X25519MLKEM768,
    layout: HybridLayout {
        classical_share_len: X25519_SHARE_LEN,
        post_quantum_client_share_len: MLKEM768_ENCAP_KEY_LEN,
        post_quantum_server_share_len: MLKEM768_CIPHERTEXT_LEN,
        post_quantum_first: true,
    },
};

/// RFC 10024 `secp256r1MLKEM768` (`0x11EB`): P-256 || FIPS 203 ML-KEM-768.
pub static SECP256R1MLKEM768: &dyn SupportedKxGroup = &HybridKx {
    classical: rustls::crypto::ring::kx_group::SECP256R1,
    post_quantum: &MLKEM768_KX,
    name: NamedGroup::secp256r1MLKEM768,
    layout: HybridLayout {
        classical_share_len: SECP256R1_SHARE_LEN,
        post_quantum_client_share_len: MLKEM768_ENCAP_KEY_LEN,
        post_quantum_server_share_len: MLKEM768_CIPHERTEXT_LEN,
        post_quantum_first: false,
    },
};

impl SupportedKxGroup for HybridKx {
    fn start(&self) -> Result<Box<dyn ActiveKeyExchange>, Error> {
        let classical = self.classical.start()?;
        let post_quantum = self.post_quantum.start()?;
        let combined_pub_key = self
            .layout
            .concat(post_quantum.pub_key(), classical.pub_key());

        Ok(Box::new(ActiveHybridKx {
            classical,
            post_quantum,
            name: self.name,
            layout: self.layout,
            combined_pub_key,
        }))
    }

    fn start_and_complete(&self, client_share: &[u8]) -> Result<CompletedKeyExchange, Error> {
        let (pq_share, classical_share) = self
            .layout
            .split_client_share(client_share)
            .ok_or(INVALID_KEY_SHARE)?;

        let cl = self.classical.start_and_complete(classical_share)?;
        let pq = self.post_quantum.start_and_complete(pq_share)?;

        let combined_pub_key = self.layout.concat(&pq.pub_key, &cl.pub_key);
        let secret = self
            .layout
            .concat(pq.secret.secret_bytes(), cl.secret.secret_bytes());

        Ok(CompletedKeyExchange {
            group: self.name,
            pub_key: combined_pub_key,
            secret: SharedSecret::from(secret),
        })
    }

    fn ffdhe_group(&self) -> Option<FfdheGroup<'static>> {
        None
    }

    fn name(&self) -> NamedGroup {
        self.name
    }

    fn usable_for_version(&self, version: ProtocolVersion) -> bool {
        version == ProtocolVersion::TLSv1_3
    }
}

struct ActiveHybridKx {
    classical: Box<dyn ActiveKeyExchange>,
    post_quantum: Box<dyn ActiveKeyExchange>,
    name: NamedGroup,
    layout: HybridLayout,
    combined_pub_key: Vec<u8>,
}

impl ActiveKeyExchange for ActiveHybridKx {
    fn complete(self: Box<Self>, peer_pub_key: &[u8]) -> Result<SharedSecret, Error> {
        let (pq_share, classical_share) = self
            .layout
            .split_server_share(peer_pub_key)
            .ok_or(INVALID_KEY_SHARE)?;

        let cl = self.classical.complete(classical_share)?;
        let pq = self.post_quantum.complete(pq_share)?;

        let secret = self.layout.concat(pq.secret_bytes(), cl.secret_bytes());
        Ok(SharedSecret::from(secret))
    }

    /// Exposes the classical share so `rustls` sends both `X25519MLKEM768` and
    /// `X25519` in a single `ClientHello`, preventing HelloRetryRequest latency
    /// when connecting to classical-only TLS 1.3 servers.
    fn hybrid_component(&self) -> Option<(NamedGroup, &[u8])> {
        Some((self.classical.group(), self.classical.pub_key()))
    }

    fn complete_hybrid_component(
        self: Box<Self>,
        peer_pub_key: &[u8],
    ) -> Result<SharedSecret, Error> {
        self.classical.complete(peer_pub_key)
    }

    fn pub_key(&self) -> &[u8] {
        &self.combined_pub_key
    }

    fn ffdhe_group(&self) -> Option<FfdheGroup<'static>> {
        None
    }

    fn group(&self) -> NamedGroup {
        self.name
    }
}

/// Constructs KalderaShield's `rustls` [`CryptoProvider`] with hybrid
/// Post-Quantum key exchange (`X25519MLKEM768`, `secp256r1MLKEM768`) prioritized
/// ahead of `ring`'s classical ECDHE groups (`X25519`, `SECP256R1`, `SECP384R1`).
pub fn hybrid_pq_crypto_provider() -> CryptoProvider {
    // `rustls` 0.23.48 deprecated `ring::default_provider()` solely because
    // `ring` lacks built-in post-quantum key exchange. We use it strictly as
    // the base symmetric/signature provider and immediately prepend our
    // FIPS 203 hybrid PQ groups (`X25519MLKEM768`, `secp256r1MLKEM768`) below.
    #[allow(deprecated)]
    let mut provider = rustls::crypto::ring::default_provider();
    let mut kx_groups: Vec<&'static dyn SupportedKxGroup> =
        Vec::with_capacity(provider.kx_groups.len() + 3);
    kx_groups.push(X25519MLKEM768);
    kx_groups.push(SECP256R1MLKEM768);
    // Keep X25519 as the first classical group so rustls 0.23.49+'s
    // `PostQuantumAndClassical` selector picks X25519 and reuses
    // X25519MLKEM768's zero-cost `hybrid_component()` share instead of
    // generating a separate SECP384R1 key exchange.
    kx_groups.push(rustls::crypto::ring::kx_group::X25519);
    for group in provider.kx_groups {
        if group.name() != NamedGroup::X25519MLKEM768
            && group.name() != NamedGroup::secp256r1MLKEM768
            && group.name() != NamedGroup::X25519
        {
            kx_groups.push(group);
        }
    }
    provider.kx_groups = kx_groups;
    provider
}

/// Installs KalderaShield's hybrid Post-Quantum [`CryptoProvider`] as the
/// process-wide `rustls` default so third-party consumers such as
/// `tauri-plugin-updater` also negotiate `X25519MLKEM768` automatically.
///
/// Safe to call multiple times: if a default provider is already installed,
/// this is a no-op.
pub fn install_default_crypto_provider() {
    let _ = hybrid_pq_crypto_provider().install_default();
}

/// Builds a hardened `rustls::ClientConfig` with:
/// - Hybrid Post-Quantum key exchange (`X25519MLKEM768` preferred,
///   `secp256r1MLKEM768` secondary, classical ECDHE fallback),
/// - Bundled Mozilla WebPKI root certificates (`webpki-roots`),
/// - Safe default protocol versions (TLS 1.3 preferred, TLS 1.2 fallback).
pub fn build_client_config(context: &str) -> Result<rustls::ClientConfig, String> {
    let mut roots = rustls::RootCertStore::empty();
    roots.extend(webpki_roots::TLS_SERVER_ROOTS.iter().cloned());

    Ok(
        rustls::ClientConfig::builder_with_provider(Arc::new(hybrid_pq_crypto_provider()))
            .with_safe_default_protocol_versions()
            .map_err(|error| format!("failed to build {context} TLS configuration: {error}"))?
            .with_root_certificates(roots)
            .with_no_client_auth(),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use rustls::pki_types::ServerName;
    use rustls::ClientConnection;

    #[test]
    fn provider_prioritizes_hybrid_pq_groups_ahead_of_classical_fallbacks() {
        let provider = hybrid_pq_crypto_provider();
        let names: Vec<NamedGroup> = provider.kx_groups.iter().map(|g| g.name()).collect();

        assert_eq!(names[0], NamedGroup::X25519MLKEM768);
        assert_eq!(names[1], NamedGroup::secp256r1MLKEM768);
        assert!(
            names.contains(&NamedGroup::X25519),
            "classical X25519 fallback must remain present"
        );
        assert!(
            names.contains(&NamedGroup::secp256r1),
            "classical P-256 fallback must remain present"
        );
        assert!(X25519MLKEM768.usable_for_version(ProtocolVersion::TLSv1_3));
        assert!(!X25519MLKEM768.usable_for_version(ProtocolVersion::TLSv1_2));
        assert!(SECP256R1MLKEM768.usable_for_version(ProtocolVersion::TLSv1_3));
        assert!(!SECP256R1MLKEM768.usable_for_version(ProtocolVersion::TLSv1_2));
    }

    #[test]
    fn x25519_mlkem768_roundtrip_matches_rfc10024_layout() {
        let client = X25519MLKEM768
            .start()
            .expect("client key exchange should start");
        assert_eq!(client.group(), NamedGroup::X25519MLKEM768);
        assert_eq!(
            client.pub_key().len(),
            MLKEM768_ENCAP_KEY_LEN + X25519_SHARE_LEN
        );

        // RFC 10024: X25519MLKEM768 places ML-KEM-768 first, X25519 second.
        let (hybrid_group, hybrid_classical_pk) = client
            .hybrid_component()
            .expect("X25519MLKEM768 must expose X25519 hybrid component");
        assert_eq!(hybrid_group, NamedGroup::X25519);
        assert_eq!(hybrid_classical_pk.len(), X25519_SHARE_LEN);
        assert_eq!(
            &client.pub_key()[MLKEM768_ENCAP_KEY_LEN..],
            hybrid_classical_pk
        );

        let server = X25519MLKEM768
            .start_and_complete(client.pub_key())
            .expect("server encapsulation + X25519 agreement should succeed");
        assert_eq!(server.group, NamedGroup::X25519MLKEM768);
        assert_eq!(
            server.pub_key.len(),
            MLKEM768_CIPHERTEXT_LEN + X25519_SHARE_LEN
        );
        assert_eq!(server.secret.secret_bytes().len(), 64);

        let client_secret = client
            .complete(&server.pub_key)
            .expect("client decapsulation + X25519 agreement should succeed");
        assert_eq!(client_secret.secret_bytes(), server.secret.secret_bytes());
    }

    #[test]
    fn secp256r1_mlkem768_roundtrip_matches_rfc10024_layout() {
        let client = SECP256R1MLKEM768
            .start()
            .expect("client key exchange should start");
        assert_eq!(client.group(), NamedGroup::secp256r1MLKEM768);
        assert_eq!(
            client.pub_key().len(),
            SECP256R1_SHARE_LEN + MLKEM768_ENCAP_KEY_LEN
        );

        // RFC 10024: secp256r1MLKEM768 places P-256 first, ML-KEM-768 second.
        let (hybrid_group, hybrid_classical_pk) = client
            .hybrid_component()
            .expect("secp256r1MLKEM768 must expose P-256 hybrid component");
        assert_eq!(hybrid_group, NamedGroup::secp256r1);
        assert_eq!(hybrid_classical_pk.len(), SECP256R1_SHARE_LEN);
        assert_eq!(
            &client.pub_key()[..SECP256R1_SHARE_LEN],
            hybrid_classical_pk
        );

        let server = SECP256R1MLKEM768
            .start_and_complete(client.pub_key())
            .expect("server P-256 + ML-KEM-768 agreement should succeed");
        assert_eq!(server.group, NamedGroup::secp256r1MLKEM768);
        assert_eq!(
            server.pub_key.len(),
            SECP256R1_SHARE_LEN + MLKEM768_CIPHERTEXT_LEN
        );
        assert_eq!(server.secret.secret_bytes().len(), 64);

        let client_secret = client
            .complete(&server.pub_key)
            .expect("client P-256 + ML-KEM-768 completion should succeed");
        assert_eq!(client_secret.secret_bytes(), server.secret.secret_bytes());
    }

    #[test]
    fn hybrid_component_falls_back_cleanly_to_classical_x25519() {
        let client = X25519MLKEM768
            .start()
            .expect("client key exchange should start");
        let (group, classical_client_pub) = client
            .hybrid_component()
            .expect("hybrid component must exist");
        assert_eq!(group, NamedGroup::X25519);

        let classical_server = rustls::crypto::ring::kx_group::X25519
            .start_and_complete(classical_client_pub)
            .expect("classical server should complete against piggybacked share");
        let client_secret = client
            .complete_hybrid_component(&classical_server.pub_key)
            .expect("client should complete classical fallback");

        assert_eq!(client_secret.secret_bytes().len(), 32);
        assert_eq!(
            client_secret.secret_bytes(),
            classical_server.secret.secret_bytes()
        );
    }

    #[test]
    fn rejects_malformed_and_non_canonical_key_shares() {
        // Truncated client share
        assert!(X25519MLKEM768.start_and_complete(&[0u8; 64]).is_err());

        // Non-canonical ML-KEM-768 encapsulation key (all 0xFF violates < q=3329)
        let bad_encap_share = vec![0xFFu8; MLKEM768_ENCAP_KEY_LEN + X25519_SHARE_LEN];
        assert!(X25519MLKEM768.start_and_complete(&bad_encap_share).is_err());

        // Truncated server share
        let client = X25519MLKEM768.start().expect("client start");
        assert!(client.complete(&[0u8; 100]).is_err());
    }

    #[test]
    fn client_hello_advertises_x25519_mlkem768_and_x25519_key_shares() {
        let config = build_client_config("test").expect("PQ TLS config should build");
        assert_eq!(
            config.crypto_provider().kx_groups[0].name(),
            NamedGroup::X25519MLKEM768
        );

        let server_name = ServerName::try_from("api.pwnedpasswords.com").expect("valid SNI");
        let mut conn =
            ClientConnection::new(Arc::new(config), server_name).expect("TLS client connection");
        let mut client_hello = Vec::new();
        conn.write_tls(&mut client_hello)
            .expect("write ClientHello bytes");

        // KeyShareEntry header for X25519MLKEM768: group 0x11EC + length 1216 (0x04C0)
        let pq_key_share_header: [u8; 4] = [0x11, 0xEC, 0x04, 0xC0];
        assert!(
            client_hello.windows(4).any(|w| w == pq_key_share_header),
            "ClientHello must include X25519MLKEM768 (0x11EC, 1216B) key share"
        );

        // Piggybacked classical X25519 KeyShareEntry header: group 0x001D + length 32 (0x0020)
        let classical_key_share_header: [u8; 4] = [0x00, 0x1D, 0x00, 0x20];
        assert!(
            client_hello
                .windows(4)
                .any(|w| w == classical_key_share_header),
            "ClientHello must piggyback X25519 (0x001D, 32B) key share for 1-RTT fallback"
        );
    }

    // Not part of offline `cargo test`: reaches a real PQ-capable TLS 1.3 server
    // (`api.pwnedpasswords.com` on Cloudflare edge) and asserts that the live
    // handshake actually negotiates `X25519MLKEM768` (`0x11EC`).
    #[test]
    #[ignore = "reaches the network"]
    fn negotiates_x25519_mlkem768_with_live_pq_server() {
        use std::io::{Read, Write};
        use std::net::TcpStream;

        let config = Arc::new(build_client_config("live-pq-test").expect("PQ TLS config"));
        let server_name = ServerName::try_from("api.pwnedpasswords.com").expect("valid SNI");
        let mut conn = ClientConnection::new(config, server_name).expect("TLS client");
        let mut tcp = TcpStream::connect("api.pwnedpasswords.com:443").expect("TCP connect");
        let mut stream = rustls::Stream::new(&mut conn, &mut tcp);
        stream
            .write_all(b"HEAD /range/00000 HTTP/1.1\r\nHost: api.pwnedpasswords.com\r\nConnection: close\r\n\r\n")
            .expect("TLS handshake and HTTP write");
        let mut resp = [0u8; 64];
        let _ = stream.read(&mut resp);

        let negotiated = conn
            .negotiated_key_exchange_group()
            .expect("negotiated key exchange group must be present");
        assert_eq!(negotiated.name(), NamedGroup::X25519MLKEM768);
        assert_eq!(conn.protocol_version(), Some(ProtocolVersion::TLSv1_3));
    }
}
