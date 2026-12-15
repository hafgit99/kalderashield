import { describe, expect, it } from 'vitest';

import {
  MAX_CAPTURED_CREDENTIAL_TITLE_LENGTH,
  sanitizeCredentialTitle,
} from './titleSanitizer';

describe('sanitizeCredentialTitle', () => {
  it('collapses whitespace and strips leading unread counters', () => {
    expect(sanitizeCredentialTitle('  (12)  GitHub \n  Sign in  ', 'github.com')).toBe(
      'GitHub Sign in',
    );
    expect(sanitizeCredentialTitle('[99+] (3) Corporate Mail Portal', 'mail.corp.example')).toBe(
      'Corporate Mail Portal',
    );
  });

  it('falls back to hostname without www. when title is empty or counter-only', () => {
    expect(sanitizeCredentialTitle('   ', 'www.example.org')).toBe('example.org');
    expect(sanitizeCredentialTitle(undefined, 'WWW.Bank.Example.com')).toBe('Bank.Example.com');
    expect(sanitizeCredentialTitle(null, '')).toBe('');
  });

  it('caps very long SEO page titles cleanly at word boundaries', () => {
    const seoTitle =
      'Sign in to Your Enterprise Cloud Security Console — Manage Identities, Audit Logs, Hardware Keys, and Zero-Trust Policies Online';
    const result = sanitizeCredentialTitle(seoTitle, 'console.example.com');

    expect(result.length).toBeLessThanOrEqual(MAX_CAPTURED_CREDENTIAL_TITLE_LENGTH);
    expect(result.endsWith('…')).toBe(true);
    expect(result.endsWith(' …')).toBe(false);
    expect(result.endsWith('—…')).toBe(false);
  });

  it('hard-caps unbroken strings without spaces', () => {
    const unbroken = 'x'.repeat(200);
    const result = sanitizeCredentialTitle(unbroken, 'example.com', 64);

    expect(result.length).toBe(64);
    expect(result.endsWith('…')).toBe(true);
  });
});
