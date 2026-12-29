import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  assertIsolatedStressEnvironment,
  captureMemoryMb,
  createDeterministicBuffer,
  getStressLimits,
  recordStressMetric,
  resetStressSession,
} from './helpers/stressHarness';
import {
  decryptAttachmentData,
  encryptAttachmentData,
  type AttachmentRecord,
} from '../../src/lib/attachments';
import { openVaultSession } from '../../src/lib/vaultSession';
import {
  BackupValidationError,
  validateBackupPayload,
  validationErrorCodes,
} from '../../src/lib/backupValidation';

const { profile, limits } = getStressLimits();
const MB = 1024 * 1024;
const MAX_ATTACHMENT_BYTES = 250 * MB;

describe(`Stres Testi — Büyük Dosya Ekleri (${profile})`, () => {
  beforeAll(() => {
    assertIsolatedStressEnvironment();
    resetStressSession();
    const syntheticKey = new Uint8Array(32).fill(0x3c);
    openVaultSession('stress-only-master-pass', 'stress-only-backup-pass', syntheticKey);
  });

  afterAll(() => {
    resetStressSession();
  });

  for (const sizeMb of limits.attachmentSizesMb) {
    it(`encrypts, verifies, and decrypts a ${sizeMb} MB attachment with HKDF-SHA256 + AES-256-GCM + AAD v1`, async () => {
      const sizeBytes = sizeMb * MB;
      const attachmentId = `stress-att-${sizeMb}mb`;
      const memBefore = captureMemoryMb();

      const raw = createDeterministicBuffer(sizeBytes);
      const rawView = new Uint8Array(raw);
      const expectedFirst = rawView[0];
      const expectedMid = rawView[Math.floor(sizeBytes / 2)];
      const expectedLast = rawView[sizeBytes - 1];

      const encStart = performance.now();
      const encrypted = await encryptAttachmentData(attachmentId, raw);
      const encMs = performance.now() - encStart;

      const record: AttachmentRecord = {
        id: attachmentId,
        name: `stress-${sizeMb}mb.bin`,
        type: 'application/octet-stream',
        size: sizeBytes,
        ...encrypted,
      };

      const decStart = performance.now();
      const decrypted = await decryptAttachmentData(record);
      const decMs = performance.now() - decStart;

      const memAfter = captureMemoryMb();
      const decView = new Uint8Array(decrypted);

      expect(decrypted.byteLength).toBe(sizeBytes);
      expect(decView[0]).toBe(expectedFirst);
      expect(decView[Math.floor(sizeBytes / 2)]).toBe(expectedMid);
      expect(decView[sizeBytes - 1]).toBe(expectedLast);

      const totalMs = Math.round(encMs + decMs);
      const encMbps = Math.round((sizeMb / Math.max(encMs / 1000, 0.001)) * 10) / 10;
      const decMbps = Math.round((sizeMb / Math.max(decMs / 1000, 0.001)) * 10) / 10;

      recordStressMetric({
        suite: 'attachments',
        scenario: `roundtrip-${sizeMb}mb`,
        status: 'pass',
        durationMs: totalMs,
        throughput: `Şifrele: ${encMbps} MB/sn · Çöz: ${decMbps} MB/sn`,
        memoryBeforeMb: memBefore,
        memoryAfterMb: memAfter,
        memoryDeltaRssMb: Math.round((memAfter.rssMb - memBefore.rssMb) * 100) / 100,
        notes: `${sizeMb} MB dosya HKDF-SHA256 + AES-256-GCM + AAD v1 ile doğrulandı (baş/orta/son bayt eşleşti).`,
      });
    });
  }

  it('rejects tampered ciphertext and mismatched AAD record IDs on multi-MB attachment payloads', async () => {
    const start = performance.now();
    const raw = createDeterministicBuffer(2 * MB);
    const encrypted = await encryptAttachmentData('stress-aad-owner-a', raw);

    // 1. Flip one byte in ciphertext
    const tamperedBytes = new Uint8Array(encrypted.data.slice(0));
    tamperedBytes[128] = (tamperedBytes[128] ?? 0) ^ 0xff;
    const tamperedRecord: AttachmentRecord = {
      id: 'stress-aad-owner-a',
      name: 'tampered.bin',
      type: 'application/octet-stream',
      size: raw.byteLength,
      ...encrypted,
      data: tamperedBytes.buffer,
    };
    await expect(decryptAttachmentData(tamperedRecord)).rejects.toThrow();

    // 2. Swap attachment ID (AAD v1 binding must fail)
    const swappedRecord: AttachmentRecord = {
      id: 'stress-aad-owner-b',
      name: 'swapped.bin',
      type: 'application/octet-stream',
      size: raw.byteLength,
      ...encrypted,
    };
    await expect(decryptAttachmentData(swappedRecord)).rejects.toThrow();

    recordStressMetric({
      suite: 'attachments',
      scenario: 'tamper-and-aad-v1-binding',
      status: 'pass',
      durationMs: Math.round(performance.now() - start),
      notes: '1 bit bozulma ve başka karta taşıma (AAD v1 uyuşmazlığı) güvenli şekilde reddedildi.',
    });
  });

  it('enforces the exact 250 MB attachment size limit in backup validation', () => {
    const start = performance.now();
    const validEnvelope = {
      version: '7.0',
      app: 'KalderaShield',
      exportedAt: '2026-01-01T00:00:00.000Z',
      items: [
        {
          id: 'att-limit-item',
          title: 'Limit Test',
          category: 'login',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      attachments: [
        {
          id: 'att-exact-250',
          name: 'exact-250mb.zip',
          type: 'application/zip',
          size: MAX_ATTACHMENT_BYTES,
          dataBase64: 'AAAA',
        },
      ],
    };

    const ok = validateBackupPayload(validEnvelope, 1024);
    expect(ok.attachments).toHaveLength(1);

    const oversizedEnvelope = {
      ...validEnvelope,
      attachments: [
        {
          ...validEnvelope.attachments[0],
          size: MAX_ATTACHMENT_BYTES + 1,
        },
      ],
    };

    let caughtCode: string | null = null;
    try {
      validateBackupPayload(oversizedEnvelope, 1024);
    } catch (error) {
      if (error instanceof BackupValidationError) {
        caughtCode = error.code;
      }
    }
    expect(caughtCode).toBe(validationErrorCodes.attachmentTooLarge);

    recordStressMetric({
      suite: 'attachments',
      scenario: 'boundary-250mb-limit',
      status: 'pass',
      durationMs: Math.round(performance.now() - start),
      notes: 'Tam 250 MB kabul edildi, 250 MB + 1 bayt kesin olarak reddedildi.',
    });
  });
});
