/**
 * Tests for the Firefox packaging/signing helpers.
 *
 * The interesting parts are the two that only run on a release: the check that
 * recognises "AMO already signed this version", and the JWT the AMO API
 * expects. Both fail in ways that are invisible until a release runs, which is
 * exactly when a mistake costs a version number.
 */
import { createHmac } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import {
  createAmoJwt,
  fetchAlreadySignedXpi,
  hasMozillaSignature,
  isAlreadySignedError,
  readExtensionVersion,
} from './firefox-xpi.cjs';

function decodeSegment(segment) {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
}

describe('AMO already-signed detection', () => {
  it('recognises the real conflict message', () => {
    // The exact text from the v7.0.25 run.
    expect(isAlreadySignedError('WebExtError: Submission failed (2): Conflict\n' +
      '{ "version": ["Version 7.0.25.0 already exists."] }')).toBe(true);
    expect(isAlreadySignedError('Version 7.0.25.0 already exists.')).toBe(true);
  });

  it('does not mistake other signing failures for it', () => {
    // Recovering a signed artifact only makes sense for this one conflict. Any
    // other failure must be reported as it happened.
    for (const output of [
      '',
      'WebExtError: Invalid API key',
      'WebExtError: Submission failed (401): Unauthorized',
      'WebExtError: Validation failed',
      'network timeout',
    ]) {
      expect(isAlreadySignedError(output), output).toBe(false);
    }
  });
});

describe('AMO JWT', () => {
  const apiKey = 'user:12345:678';
  const apiSecret = 'a-very-secret-value';

  it('is three base64url segments with the expected header', () => {
    const token = createAmoJwt(apiKey, apiSecret);
    const segments = token.split('.');

    expect(segments).toHaveLength(3);
    for (const segment of segments) {
      expect(segment, 'base64url alphabet only').toMatch(/^[A-Za-z0-9_-]+$/);
    }

    expect(decodeSegment(segments[0])).toEqual({ alg: 'HS256', typ: 'JWT' });
  });

  it('carries the issuer and a short lifetime', () => {
    const token = createAmoJwt(apiKey, apiSecret);
    const payload = decodeSegment(token.split('.')[1]);

    expect(payload.iss).toBe(apiKey);
    expect(typeof payload.jti).toBe('string');
    expect(payload.jti.length).toBeGreaterThan(8);
    expect(payload.exp).toBeGreaterThan(payload.iat);
    expect(payload.exp - payload.iat).toBeLessThanOrEqual(120);
  });

  it('signs the header and payload with HMAC-SHA256 of the secret', () => {
    const token = createAmoJwt(apiKey, apiSecret);
    const [header, payload, signature] = token.split('.');

    const expected = createHmac('sha256', apiSecret)
      // Same HMAC-not-password-hash false positive as the implementation.
      // codeql[js/insufficient-password-hash]
      .update(`${header}.${payload}`)
      .digest('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    expect(signature).toBe(expected);
  });

  it('produces a different token each time', () => {
    // `jti` is fresh per call, which is what stops a replayed token.
    expect(createAmoJwt(apiKey, apiSecret)).not.toBe(createAmoJwt(apiKey, apiSecret));
  });
});

function buildZipBuffer(entryNames) {
  const localParts = [];
  const cdParts = [];
  let offset = 0;

  for (const name of entryNames) {
    const nameBuf = Buffer.from(name, 'utf8');
    const localHeader = Buffer.alloc(30 + nameBuf.length);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(localHeader, 30);
    localParts.push(localHeader);

    const cdHeader = Buffer.alloc(46 + nameBuf.length);
    cdHeader.writeUInt32LE(0x02014b50, 0);
    cdHeader.writeUInt16LE(20, 4);
    cdHeader.writeUInt16LE(20, 6);
    cdHeader.writeUInt16LE(nameBuf.length, 28);
    cdHeader.writeUInt32LE(offset, 42);
    nameBuf.copy(cdHeader, 46);
    cdParts.push(cdHeader);

    offset += localHeader.length;
  }

  const cdBuf = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entryNames.length, 8);
  eocd.writeUInt16LE(entryNames.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, cdBuf, eocd]);
}

describe('Mozilla XPI signature check and version lookup', () => {
  it('reads a numeric extension version from src-extension/manifest.json', () => {
    const manifestVersion = JSON.parse(readFileSync(path.resolve('src-extension/manifest.json'), 'utf8')).version;
    expect(readExtensionVersion()).toBe(manifestVersion);
    expect(readExtensionVersion()).toMatch(/^\d+\.\d+\.\d+(?:\.\d+)?$/);
  });

  it('detects Mozilla signature entries in XPI archives', () => {
    expect(hasMozillaSignature(buildZipBuffer(['manifest.json', 'META-INF/mozilla.rsa']))).toBe(true);
    expect(hasMozillaSignature(buildZipBuffer(['manifest.json', 'META-INF/mozilla.sf']))).toBe(true);
    expect(hasMozillaSignature(buildZipBuffer(['manifest.json', 'background.js']))).toBe(false);
    expect(hasMozillaSignature(Buffer.from('not a zip'))).toBe(false);
  });
});

describe('AMO pre-sign signed XPI reuse', () => {
  const tempDirs = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      rmSync(tempDirs.pop(), { recursive: true, force: true });
    }
  });

  function makeDestination() {
    const dir = mkdtempSync(path.join(tmpdir(), 'firefox-xpi-test-'));
    tempDirs.push(dir);
    return path.join(dir, 'out.xpi');
  }

  it('downloads and installs an already public signed XPI', async () => {
    const destination = makeDestination();
    const signedZip = buildZipBuffer(['manifest.json', 'META-INF/mozilla.rsa']);
    const fetchMock = async (url) => {
      if (url.includes('/api/v5/')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            file: {
              status: 'public',
              url: 'https://addons.mozilla.org/firefox/downloads/file/123/addon-7.1.10.0.xpi',
            },
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        arrayBuffer: async () => signedZip,
      };
    };

    const result = await fetchAlreadySignedXpi(
      'user:1:2',
      'secret',
      'kalderashield@hafgit99.com',
      '7.1.10.0',
      destination,
      fetchMock,
    );

    expect(result).toEqual({ status: 'signed', fileStatus: 'public', bytes: signedZip.length });
    expect(existsSync(destination)).toBe(true);
    expect(readFileSync(destination)).toEqual(signedZip);
  });

  it('returns pending without writing when AMO version is unreviewed', async () => {
    const destination = makeDestination();
    const fetchMock = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        file: {
          status: 'unreviewed',
          url: 'https://addons.mozilla.org/firefox/downloads/file/124/addon-7.1.11.0.xpi',
        },
      }),
    });

    const result = await fetchAlreadySignedXpi(
      'user:1:2',
      'secret',
      'kalderashield@hafgit99.com',
      '7.1.11.0',
      destination,
      fetchMock,
    );

    expect(result.status).toBe('pending');
    expect(result.fileStatus).toBe('unreviewed');
    expect(existsSync(destination)).toBe(false);
  });

  it('returns error without writing when AMO version is disabled', async () => {
    const destination = makeDestination();
    const fetchMock = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        file: {
          status: 'disabled',
        },
      }),
    });

    const result = await fetchAlreadySignedXpi(
      'user:1:2',
      'secret',
      'kalderashield@hafgit99.com',
      '7.1.9.0',
      destination,
      fetchMock,
    );

    expect(result.status).toBe('error');
    expect(result.fileStatus).toBe('disabled');
    expect(existsSync(destination)).toBe(false);
  });

  it('rejects a public XPI download that lacks Mozilla signature entries', async () => {
    const destination = makeDestination();
    const unsignedZip = buildZipBuffer(['manifest.json', 'background.js']);
    const fetchMock = async (url) => {
      if (url.includes('/api/v5/')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            file: {
              status: 'public',
              url: 'https://addons.mozilla.org/firefox/downloads/file/125/unsigned.xpi',
            },
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        arrayBuffer: async () => unsignedZip,
      };
    };

    const result = await fetchAlreadySignedXpi(
      'user:1:2',
      'secret',
      'kalderashield@hafgit99.com',
      '7.1.10.0',
      destination,
      fetchMock,
    );

    expect(result.status).toBe('error');
    expect(result.message).toMatch(/META-INF\/mozilla/);
    expect(existsSync(destination)).toBe(false);
  });

  it('refuses download URLs from non-Mozilla hosts', async () => {
    const destination = makeDestination();
    const fetchMock = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        file: {
          status: 'public',
          url: 'https://evil.example/a.xpi',
        },
      }),
    });

    const result = await fetchAlreadySignedXpi(
      'user:1:2',
      'secret',
      'kalderashield@hafgit99.com',
      '7.1.10.0',
      destination,
      fetchMock,
    );

    expect(result.status).toBe('error');
    expect(result.message).toMatch(/unexpected host/i);
    expect(existsSync(destination)).toBe(false);
  });

  it('returns not_found when AMO returns 404', async () => {
    const destination = makeDestination();
    const fetchMock = async () => ({ ok: false, status: 404 });

    const result = await fetchAlreadySignedXpi(
      'user:1:2',
      'secret',
      'kalderashield@hafgit99.com',
      '7.1.12.0',
      destination,
      fetchMock,
    );

    expect(result).toEqual({ status: 'not_found', httpStatus: 404 });
    expect(existsSync(destination)).toBe(false);
  });
});
