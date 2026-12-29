import { beforeAll, describe, expect, it } from 'vitest';
import {
  assertIsolatedStressEnvironment,
  captureMemoryMb,
  generateSyntheticVaultItems,
  getStressLimits,
  recordStressMetric,
} from './helpers/stressHarness';
import { parseUniversalImport } from '../../src/lib/importer';
import {
  BackupValidationError,
  MAX_BACKUP_FILE_SIZE,
  validateBackupPayload,
  validationErrorCodes,
} from '../../src/lib/backupValidation';

const { profile, limits } = getStressLimits();

function csvCell(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}

describe(`Stres Testi — Büyük Yedekleme ve İçe Aktarım (${profile})`, () => {
  beforeAll(() => {
    assertIsolatedStressEnvironment();
  });

  it(`parses a ${limits.importItems}-item JSON universal import payload cleanly`, () => {
    const items = generateSyntheticVaultItems(limits.importItems, 0x301);
    const jsonPayload = JSON.stringify(items);
    const payloadMb = Math.round((jsonPayload.length / (1024 * 1024)) * 100) / 100;
    const memBefore = captureMemoryMb();

    const start = performance.now();
    const result = parseUniversalImport(jsonPayload);
    const durationMs = Math.round(performance.now() - start);
    const memAfter = captureMemoryMb();

    expect(result.type).toBe('success');
    if (result.type === 'success') {
      expect(result.items).toHaveLength(limits.importItems);
    }

    const rate = Math.round((limits.importItems / Math.max(durationMs, 1)) * 1000);
    recordStressMetric({
      suite: 'backup-import',
      scenario: `json-import-${limits.importItems}`,
      status: 'pass',
      durationMs,
      throughput: `${rate} kayıt/sn (${payloadMb} MB JSON)`,
      memoryBeforeMb: memBefore,
      memoryAfterMb: memAfter,
      memoryDeltaRssMb: Math.round((memAfter.rssMb - memBefore.rssMb) * 100) / 100,
      notes: `${limits.importItems} kayıtlık JSON yedeği kayıpsız ayrıştırıldı.`,
    });
  });

  it(`parses a ${limits.importItems}-row CSV import with quoted commas, newlines, and Turkish Unicode`, () => {
    const header = 'name,url,username,password,note';
    const rows = new Array<string>(limits.importItems);
    for (let i = 0; i < limits.importItems; i++) {
      rows[i] = [
        csvCell(`Hesap, Şirket #${i + 1}`),
        csvCell(`https://portal-${i % 25}.example.com/login`),
        csvCell(`kullanici_${i}@example.com`),
        csvCell(`P@ss!"word_${i}`),
        csvCell(`Satır 1\nTürkçe: çğıöşü ${i}`),
      ].join(',');
    }
    const csvPayload = `${header}\n${rows.join('\n')}`;
    const payloadMb = Math.round((csvPayload.length / (1024 * 1024)) * 100) / 100;
    const memBefore = captureMemoryMb();

    const start = performance.now();
    const result = parseUniversalImport(csvPayload);
    const durationMs = Math.round(performance.now() - start);
    const memAfter = captureMemoryMb();

    expect(result.type).toBe('success');
    if (result.type === 'success') {
      expect(result.items).toHaveLength(limits.importItems);
    }

    const rate = Math.round((limits.importItems / Math.max(durationMs, 1)) * 1000);
    recordStressMetric({
      suite: 'backup-import',
      scenario: `csv-import-${limits.importItems}`,
      status: 'pass',
      durationMs,
      throughput: `${rate} satır/sn (${payloadMb} MB CSV)`,
      memoryBeforeMb: memBefore,
      memoryAfterMb: memAfter,
      memoryDeltaRssMb: Math.round((memAfter.rssMb - memBefore.rssMb) * 100) / 100,
      notes: `${limits.importItems} satırlık tırnaklı/çok satırlı CSV kayıpsız içe aktarıldı.`,
    });
  });

  it(`validates a ${limits.importItems}-item v7 backup envelope and rejects oversized (>100 MB) backups`, () => {
    const items = generateSyntheticVaultItems(limits.importItems, 0x302).map((item) => ({
      id: item.id,
      title: item.title,
      category: item.category,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    }));
    const envelope = {
      version: '7.0',
      app: 'KalderaShield',
      exportedAt: '2026-01-01T00:00:00.000Z',
      items,
      attachments: [],
    };

    const start = performance.now();
    const valid = validateBackupPayload(envelope, 10 * 1024 * 1024);
    expect(valid.items).toHaveLength(limits.importItems);

    let caughtCode: string | null = null;
    try {
      validateBackupPayload(envelope, MAX_BACKUP_FILE_SIZE + 1);
    } catch (error) {
      if (error instanceof BackupValidationError) {
        caughtCode = error.code;
      }
    }
    const durationMs = Math.round(performance.now() - start);
    expect(caughtCode).toBe(validationErrorCodes.backupTooLarge);

    recordStressMetric({
      suite: 'backup-import',
      scenario: `validate-envelope-${limits.importItems}`,
      status: 'pass',
      durationMs,
      notes: `${limits.importItems} kayıt doğrulandı ve 100 MB+1 bayt boyut sınırı güvenli şekilde reddedildi.`,
    });
  });
});
