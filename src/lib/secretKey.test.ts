import { afterEach, describe, expect, it, vi } from 'vitest';

const secureRandomBytes = vi.fn();

vi.mock('./random', () => ({
  secureRandomBytes,
}));

describe('account secret key helpers', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('generates a grouped 256-bit A4 secret key from 32 random bytes, zeroizes entropy, and handles trailing bits', async () => {
    const zeroEntropy = new Uint8Array(32);
    secureRandomBytes.mockReturnValueOnce(zeroEntropy);
    const { generateAccountSecretKey, isAccountSecretKeyFormatValid } = await import('./secretKey');

    const zeroKey = generateAccountSecretKey();
    expect(zeroKey).toBe('A4-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA');
    expect(isAccountSecretKeyFormatValid(zeroKey)).toBe(true);
    expect(secureRandomBytes).toHaveBeenCalledWith(32);

    // Full 256-bit all-ones entropy: 51 '7's + final 1 bit -> 'Q' (16 in RFC 4648 Base32)
    const maxEntropy = new Uint8Array(32).fill(0xff);
    secureRandomBytes.mockReturnValueOnce(maxEntropy);
    const maxKey = generateAccountSecretKey();
    expect(maxKey).toBe('A4-7777-7777-7777-7777-7777-7777-7777-7777-7777-7777-7777-7777-777Q');
    expect(isAccountSecretKeyFormatValid(maxKey)).toBe(true);
    // Raw entropy buffer must be wiped after encoding
    expect(maxEntropy.every((b) => b === 0)).toBe(true);

    // Non-multiple of 5 bytes to cover bits > 0 branch
    secureRandomBytes.mockReturnValueOnce(new Uint8Array([255, 255]));
    expect(generateAccountSecretKey()).toBeTruthy();
  });

  it('normalizes user-entered secret keys without preserving unsafe characters', async () => {
    const { normalizeAccountSecretKey } = await import('./secretKey');

    expect(normalizeAccountSecretKey('  a4-abcd efgh-!@#2345  ')).toBe('A4-ABCDEFGH-2345');
    expect(normalizeAccountSecretKey('  a3-abcd efgh-!@#2345  ')).toBe('A3-ABCDEFGH-2345');
  });

  it('validates both 256-bit A4 and legacy 160-bit A3 secret key formats', async () => {
    const { isAccountSecretKeyFormatValid } = await import('./secretKey');
    const validA4 = 'A4-ABCD-EFGH-JKLM-NPQR-STUV-WXYZ-2345-2673-ABCD-EFGH-JKLM-NPQR-STUV';
    const validA3 = 'A3-ABCD-EFGH-JKLM-NPQR-STUV-WXYZ-2345-2673';

    expect(isAccountSecretKeyFormatValid(validA4)).toBe(true);
    expect(isAccountSecretKeyFormatValid(validA4.toLowerCase())).toBe(true);
    expect(isAccountSecretKeyFormatValid(validA3)).toBe(true);
    expect(isAccountSecretKeyFormatValid(validA3.toLowerCase())).toBe(true);

    // Invalid prefix, mismatched group count, and non-Base32 digits (0, 1, 8, 9)
    expect(isAccountSecretKeyFormatValid(validA4.replace('A4', 'A2'))).toBe(false);
    expect(isAccountSecretKeyFormatValid(validA3.replace('A3', 'A4'))).toBe(false);
    expect(isAccountSecretKeyFormatValid(validA4.replace('A4', 'A3'))).toBe(false);
    expect(isAccountSecretKeyFormatValid('A4-ABCD-EFGH-JKLM-NPQR-STUV-WXYZ-2345-2673-ABCD-EFGH-JKLM-NPQR')).toBe(false);
    expect(isAccountSecretKeyFormatValid('A4-ABCD-EFGH-JKLM-NPQR-STUV-WXYZ-2345-2673-ABCD-EFGH-JKLM-NPQR-0189')).toBe(false);
    expect(isAccountSecretKeyFormatValid('A3-ABCD-EFGH-JKLM-NPQR-STUV-WXYZ-2345')).toBe(false);
    expect(isAccountSecretKeyFormatValid('A3-ABCD-EFGH-JKLM-NPQR-STUV-WXYZ-2345-0189')).toBe(false);
  });

  it('combines the master password with a normalized account secret key', async () => {
    const { combineMasterPasswordAndSecretKey } = await import('./secretKey');

    expect(combineMasterPasswordAndSecretKey('master pass', ' a4-abcd-efgh ')).toBe(
      'kalderashield:master pass\0A4-ABCD-EFGH',
    );
    expect(combineMasterPasswordAndSecretKey('master pass', ' a3-abcd-efgh ')).toBe(
      'kalderashield:master pass\0A3-ABCD-EFGH',
    );
  });
});
