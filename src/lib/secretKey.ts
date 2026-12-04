/**
 * @file secretKey.ts
 * @description Provides utilities for generating, normalizing, and validating account secret keys.
 *
 * DESIGN PARAMETERS:
 * - Current format (A4 — Post-Quantum hardened):
 *   - Entropy Source: 32 cryptographically secure random bytes (256 bits of entropy).
 *   - Representation: RFC 4648 Base32 encoding (52 characters from A-Z and 2-7; ceil(256 / 5) = 52).
 *   - Formatting: Grouped into 13 blocks of 4 characters separated by hyphens, prefixed with 'A4'.
 *     Format: A4-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX
 *   - Post-Quantum Security: 256-bit entropy provides a full 128-bit security margin against
 *     Grover's quantum search algorithm (NIST PQ Level 1 / CNSA 2.0) even before Argon2id KDF
 *     and master password entropy are added.
 *
 * - Legacy format (A3 — retained for backwards-compatible vault unlock & emergency kit export):
 *   - Entropy Source: 20 bytes (160 bits), 32 Base32 characters in 8 blocks of 4.
 *     Format: A3-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX
 */

import { secureRandomBytes } from './random';

const SECRET_KEY_PREFIX = 'A4';
const LEGACY_SECRET_KEY_PREFIX = 'A3';
const SECRET_KEY_ENTROPY_BYTES = 32;
const SECRET_KEY_BASE32_LENGTH = 52;

const A4_SECRET_KEY_PATTERN = new RegExp(`^${SECRET_KEY_PREFIX}(-[A-Z2-7]{4}){13}$`);
const A3_LEGACY_SECRET_KEY_PATTERN = new RegExp(`^${LEGACY_SECRET_KEY_PREFIX}(-[A-Z2-7]{4}){8}$`);

function bytesToBase32(bytes: Uint8Array): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0;
  let value = 0;
  let output = '';

  bytes.forEach((byte) => {
    value = (value << 8) | byte;
    bits += 8;

    while (bits >= 5) {
      output += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  });

  if (bits > 0) {
    output += alphabet[(value << (5 - bits)) & 31];
  }

  return output;
}

export function generateAccountSecretKey(): string {
  const entropy = secureRandomBytes(SECRET_KEY_ENTROPY_BYTES);
  try {
    const raw = bytesToBase32(entropy).slice(0, SECRET_KEY_BASE32_LENGTH);
    const groups = raw.match(/.{1,4}/g) ?? [];
    return [SECRET_KEY_PREFIX, ...groups].join('-');
  } finally {
    entropy.fill(0);
  }
}

export function normalizeAccountSecretKey(secretKey: string): string {
  return secretKey.trim().toUpperCase().replace(/\s+/g, '').replace(/[^A-Z0-9-]/g, '');
}

export function isAccountSecretKeyFormatValid(secretKey: string): boolean {
  const normalized = normalizeAccountSecretKey(secretKey);
  return A4_SECRET_KEY_PATTERN.test(normalized) || A3_LEGACY_SECRET_KEY_PATTERN.test(normalized);
}

export function combineMasterPasswordAndSecretKey(password: string, secretKey: string): string {
  return `kalderashield:${password}\0${normalizeAccountSecretKey(secretKey)}`;
}
