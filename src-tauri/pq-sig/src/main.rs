//! Standalone CLI for NIST FIPS 204 (`ML-DSA-65`) KalderaShield release
//! key generation, signing, and verification.
//!
//! Usage:
//!   pq-sign keygen
//!   pq-sign pubkey                       # reads KALDERASHIELD_PQ_SIGNING_SEED
//!   pq-sign sign <file> [--out <pqsig>]  # reads KALDERASHIELD_PQ_SIGNING_SEED
//!   pq-sign verify <file> <pqsig> [--pubkey-file <path> | --pubkey <b64>]

use kalderashield_pq_sig::{
    derive_pubkey_from_seed, generate_keypair, parse_pubkey_file_contents, serialize_envelope,
    sign_payload, verify_payload,
};
use std::env;
use std::fs;
use std::path::PathBuf;
use std::process;
use zeroize::Zeroize;

const SEED_ENV_VAR: &str = "KALDERASHIELD_PQ_SIGNING_SEED";

fn usage() -> ! {
    eprintln!(
        "Usage:\n  \
         pq-sign keygen\n  \
         pq-sign pubkey\n  \
         pq-sign sign <file> [--out <pqsig>]\n  \
         pq-sign verify <file> <pqsig> [--pubkey-file <path> | --pubkey <b64>]"
    );
    process::exit(2);
}

fn read_seed_from_env() -> Result<String, String> {
    let val = env::var(SEED_ENV_VAR)
        .map_err(|_| format!("environment variable {SEED_ENV_VAR} is not set"))?;
    let trimmed = val.trim().to_string();
    if trimmed.is_empty() {
        return Err(format!("environment variable {SEED_ENV_VAR} is empty"));
    }
    Ok(trimmed)
}

fn cmd_keygen() -> Result<(), String> {
    let kp = generate_keypair()?;
    println!("# KalderaShield ML-DSA-65 (NIST FIPS 204) Release Keypair");
    println!("# 1) Store ONLY this seed in GitHub Actions Secrets as {SEED_ENV_VAR}:");
    println!("SEED={}", kp.seed_b64);
    println!();
    println!("# 2) Commit ONLY this public key into src-tauri/pq-release-pubkey.txt:");
    println!("PUBKEY={}", kp.pubkey_b64);
    Ok(())
}

fn cmd_pubkey() -> Result<(), String> {
    let mut seed = read_seed_from_env()?;
    let res = derive_pubkey_from_seed(&seed);
    seed.zeroize();
    let pubkey = res?;
    println!("{pubkey}");
    Ok(())
}

fn cmd_sign(args: &[String]) -> Result<(), String> {
    if args.is_empty() {
        usage();
    }
    let input_path = PathBuf::from(&args[0]);
    let out_path = if args.len() == 1 {
        PathBuf::from(format!("{}.pqsig", input_path.display()))
    } else if args.len() == 3 && args[1] == "--out" {
        PathBuf::from(&args[2])
    } else {
        usage();
    };

    let payload = fs::read(&input_path)
        .map_err(|e| format!("failed to read {}: {e}", input_path.display()))?;
    let mut seed = read_seed_from_env()?;
    let envelope_res = sign_payload(&seed, &payload);
    seed.zeroize();
    let envelope = envelope_res?;
    let json = serialize_envelope(&envelope)?;
    fs::write(&out_path, json)
        .map_err(|e| format!("failed to write {}: {e}", out_path.display()))?;
    Ok(())
}

fn cmd_verify(args: &[String]) -> Result<(), String> {
    if args.len() < 2 {
        usage();
    }
    let file_path = PathBuf::from(&args[0]);
    let sig_path = PathBuf::from(&args[1]);
    let rest = &args[2..];

    let pubkey_b64 = if rest.is_empty() {
        let default_path = PathBuf::from("src-tauri/pq-release-pubkey.txt");
        let text = fs::read_to_string(&default_path)
            .map_err(|e| format!("failed to read {}: {e}", default_path.display()))?;
        parse_pubkey_file_contents(&text)?.ok_or_else(|| {
            format!(
                "{} contains no pinned ML-DSA-65 public key",
                default_path.display()
            )
        })?
    } else if rest.len() == 2 && rest[0] == "--pubkey-file" {
        let text =
            fs::read_to_string(&rest[1]).map_err(|e| format!("failed to read {}: {e}", rest[1]))?;
        parse_pubkey_file_contents(&text)?
            .ok_or_else(|| format!("{} contains no pinned ML-DSA-65 public key", rest[1]))?
    } else if rest.len() == 2 && rest[0] == "--pubkey" {
        rest[1].trim().to_string()
    } else {
        usage();
    };

    let payload =
        fs::read(&file_path).map_err(|e| format!("failed to read {}: {e}", file_path.display()))?;
    let envelope_json = fs::read_to_string(&sig_path)
        .map_err(|e| format!("failed to read {}: {e}", sig_path.display()))?;
    verify_payload(&pubkey_b64, &payload, &envelope_json)?;
    println!(
        "OK: ML-DSA-65 signature verified for {}",
        file_path.display()
    );
    Ok(())
}

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    if args.is_empty() {
        usage();
    }

    let result = match args[0].as_str() {
        "keygen" if args.len() == 1 => cmd_keygen(),
        "pubkey" if args.len() == 1 => cmd_pubkey(),
        "sign" => cmd_sign(&args[1..]),
        "verify" => cmd_verify(&args[1..]),
        _ => usage(),
    };

    if let Err(err) = result {
        eprintln!("pq-sign error: {err}");
        process::exit(1);
    }
}
