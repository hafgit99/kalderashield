import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  assertIsolatedStressEnvironment,
  captureMemoryMb,
  computeLatencyStats,
  getStressLimits,
  recordStressMetric,
  resetStressSession,
} from './helpers/stressHarness';
import {
  closeVaultSession,
  hasActiveVaultSession,
  openVaultSession,
  withActiveVaultEncryptionKey,
} from '../../src/lib/vaultSession';
import { generateTOTP } from '../../src/lib/otp';
import { generateRecoveryWords, validateRecoveryWords } from '../../src/lib/recoveryKey';

const { profile, limits } = getStressLimits();
const BASE32_SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

describe(`Stres Testi — Oturum Döngüsü, Eşzamanlı TOTP ve Kurtarma (${profile})`, () => {
  beforeAll(() => {
    assertIsolatedStressEnvironment();
    resetStressSession();
  });

  afterAll(() => {
    resetStressSession();
  });

  it(`completes ${limits.sessionCycles} rapid lock/unlock cycles with zero leaked sessions`, () => {
    const masterKey = new Uint8Array(32).fill(0x77);
    const memStart = captureMemoryMb();
    let memAfterWarmup = memStart;
    const warmupPoint = Math.max(10, Math.floor(limits.sessionCycles * 0.1));
    const samplesMs: number[] = [];
    const totalStart = performance.now();

    for (let i = 0; i < limits.sessionCycles; i++) {
      const t0 = performance.now();
      openVaultSession(`stress-pass-${i}`, `backup-pass-${i}`, masterKey);
      const keyByte = withActiveVaultEncryptionKey((key) => key[0]);
      expect(keyByte).toBe(0x77);
      closeVaultSession(true);
      expect(hasActiveVaultSession()).toBe(false);
      samplesMs.push(performance.now() - t0);

      if (i === warmupPoint) {
        memAfterWarmup = captureMemoryMb();
      }
    }

    const durationMs = Math.round(performance.now() - totalStart);
    const memEnd = captureMemoryMb();
    const heapGrowthAfterWarmup = Math.round((memEnd.heapUsedMb - memAfterWarmup.heapUsedMb) * 100) / 100;
    const opsPerSec = Math.round((limits.sessionCycles / Math.max(durationMs, 1)) * 1000);

    recordStressMetric({
      suite: 'session-churn',
      scenario: `lock-unlock-${limits.sessionCycles}-cycles`,
      status: 'pass',
      durationMs,
      throughput: `${opsPerSec} döngü/sn`,
      latency: computeLatencyStats(samplesMs),
      memoryBeforeMb: memStart,
      memoryAfterMb: memEnd,
      memoryDeltaRssMb: Math.round((memEnd.rssMb - memStart.rssMb) * 100) / 100,
      notes: `Sıfır oturum sızıntısı; ısınma sonrası heap farkı: ${heapGrowthAfterWarmup} MB.`,
    });
  });

  it(`executes ${limits.totpBursts} concurrent TOTP generations across SHA1/SHA256/SHA512`, async () => {
    const algorithms = ['SHA1', 'SHA256', 'SHA512'] as const;
    const digitsList = [6, 7, 8] as const;
    const memBefore = captureMemoryMb();
    const start = performance.now();

    const tasks = Array.from({ length: limits.totpBursts }, (_, idx) => {
      const algorithm = algorithms[idx % algorithms.length] ?? 'SHA1';
      const digits = digitsList[idx % digitsList.length] ?? 6;
      return generateTOTP(BASE32_SECRET, {
        algorithm,
        digits,
        periodSeconds: 30,
        timestampMs: 1_760_000_000_000 + idx * 1_000,
        formatted: false,
      });
    });

    const codes = await Promise.all(tasks);
    const durationMs = Math.round(performance.now() - start);
    const memAfter = captureMemoryMb();

    expect(codes).toHaveLength(limits.totpBursts);
    for (let i = 0; i < codes.length; i++) {
      const expectedDigits = digitsList[i % digitsList.length] ?? 6;
      expect(codes[i]).toMatch(new RegExp(`^\\d{${expectedDigits}}$`));
    }

    const rate = Math.round((limits.totpBursts / Math.max(durationMs, 1)) * 1000);
    recordStressMetric({
      suite: 'session-churn',
      scenario: `concurrent-totp-${limits.totpBursts}`,
      status: 'pass',
      durationMs,
      throughput: `${rate} kod/sn`,
      memoryBeforeMb: memBefore,
      memoryAfterMb: memAfter,
      memoryDeltaRssMb: Math.round((memAfter.rssMb - memBefore.rssMb) * 100) / 100,
      notes: `${limits.totpBursts} eşzamanlı TOTP kodu SHA1/SHA256/SHA512 ile doğrulandı.`,
    });
  });

  it(`generates and validates ${limits.recoveryBursts} 24-word BIP-39 recovery phrases`, () => {
    const memBefore = captureMemoryMb();
    const samplesMs: number[] = [];
    const totalStart = performance.now();

    for (let i = 0; i < limits.recoveryBursts; i++) {
      const t0 = performance.now();
      const words = generateRecoveryWords();
      expect(words).toHaveLength(24);
      expect(validateRecoveryWords(words)).toBe(true);
      samplesMs.push(performance.now() - t0);
    }

    const durationMs = Math.round(performance.now() - totalStart);
    const memAfter = captureMemoryMb();
    const rate = Math.round((limits.recoveryBursts / Math.max(durationMs, 1)) * 1000);

    recordStressMetric({
      suite: 'session-churn',
      scenario: `bip39-recovery-${limits.recoveryBursts}`,
      status: 'pass',
      durationMs,
      throughput: `${rate} anahtar/sn`,
      latency: computeLatencyStats(samplesMs),
      memoryBeforeMb: memBefore,
      memoryAfterMb: memAfter,
      memoryDeltaRssMb: Math.round((memAfter.rssMb - memBefore.rssMb) * 100) / 100,
      notes: `${limits.recoveryBursts} adet 24 kelimelik BIP-39 kurtarma anahtarı üretilip sağlama toplamıyla doğrulandı.`,
    });
  });
});
