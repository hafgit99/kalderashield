import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  assertIsolatedStressEnvironment,
  captureMemoryMb,
  computeLatencyStats,
  generateSyntheticVaultItems,
  getStressLimits,
  recordStressMetric,
  resetStressSession,
} from './helpers/stressHarness';
import {
  derivePerItemKey,
  generateSafeIv,
  webCryptoAesGcmDecrypt,
  webCryptoAesGcmEncrypt,
} from '../../src/lib/webcrypto';
import { normalizeForSearch, scoreField, scoreMultiField } from '../../src/lib/fuzzySearch';

const { profile, limits } = getStressLimits();

const SAMPLE_QUERIES = [
  'github',
  'e-devlet',
  'bankacılık',
  'proton',
  'şirket',
  'pasaport',
  'githb', // intentional typo
  'kurtarma',
  'suncu', // intentional typo
  'co.uk',
  'çğıöşü',
  'yedek',
];

describe(`Stres Testi — Dev Kasa ve Hızlı Arama (${profile})`, () => {
  beforeAll(() => {
    assertIsolatedStressEnvironment();
    resetStressSession();
  });

  afterAll(() => {
    resetStressSession();
  });

  it(`encrypts and decrypts ${limits.encryptBatch} synthetic items with per-item HKDF + AES-256-GCM keys`, async () => {
    const items = generateSyntheticVaultItems(limits.encryptBatch, 0x101);
    const masterKey = new Uint8Array(32).fill(0x5a);
    const memBefore = captureMemoryMb();
    const startTotal = performance.now();
    const samplesMs: number[] = [];

    for (const item of items) {
      const payload = JSON.stringify(item);
      const t0 = performance.now();
      const itemKey = await derivePerItemKey(masterKey, item.id);
      const encrypted = await webCryptoAesGcmEncrypt(payload, itemKey, generateSafeIv());
      const decrypted = await webCryptoAesGcmDecrypt(encrypted, itemKey);
      samplesMs.push(performance.now() - t0);
      expect(decrypted).toBe(payload);
    }

    const durationMs = Math.round(performance.now() - startTotal);
    const memAfter = captureMemoryMb();
    const opsPerSec = Math.round((items.length / Math.max(durationMs, 1)) * 1000);

    recordStressMetric({
      suite: 'vault-scale',
      scenario: `per-item-encrypt-decrypt-${items.length}`,
      status: 'pass',
      durationMs,
      throughput: `${opsPerSec} kayıt/sn`,
      latency: computeLatencyStats(samplesMs),
      memoryBeforeMb: memBefore,
      memoryAfterMb: memAfter,
      memoryDeltaRssMb: Math.round((memAfter.rssMb - memBefore.rssMb) * 100) / 100,
      notes: `${items.length} kayıt için HKDF-SHA256 alt anahtar türetme + AES-256-GCM şifreleme/çözme tam doğrulandı.`,
    });

    expect(samplesMs.length).toBe(items.length);
  });

  it(`runs ${limits.searchQueries} fuzzy multi-field searches across ${limits.vaultLarge} vault items`, () => {
    const mediumItems = generateSyntheticVaultItems(limits.vaultMedium, 0x201);
    const largeItems = generateSyntheticVaultItems(limits.vaultLarge, 0x202);
    expect(mediumItems.length).toBe(limits.vaultMedium);

    const memBefore = captureMemoryMb();
    const startTotal = performance.now();
    const queryLatencies: number[] = [];
    let matchedTotal = 0;

    for (let qIdx = 0; qIdx < limits.searchQueries; qIdx++) {
      const query = SAMPLE_QUERIES[qIdx % SAMPLE_QUERIES.length] ?? 'github';
      const t0 = performance.now();
      let matches = 0;
      for (const item of largeItems) {
        const result = scoreMultiField(
          [
            { field: 'title', value: item.title },
            { field: 'username', value: item.username },
            { field: 'url', value: item.url },
            { field: 'notes', value: item.notes ?? '' },
          ],
          query,
        );
        if (result.score > 0) {
          matches += 1;
        }
      }
      queryLatencies.push(performance.now() - t0);
      matchedTotal += matches;
    }

    const durationMs = Math.round(performance.now() - startTotal);
    const memAfter = captureMemoryMb();
    const qps = Math.round((limits.searchQueries / Math.max(durationMs, 1)) * 10000) / 10;

    recordStressMetric({
      suite: 'vault-scale',
      scenario: `fuzzy-search-${limits.vaultLarge}-items`,
      status: 'pass',
      durationMs,
      throughput: `${qps} sorgu/sn`,
      latency: computeLatencyStats(queryLatencies),
      memoryBeforeMb: memBefore,
      memoryAfterMb: memAfter,
      memoryDeltaRssMb: Math.round((memAfter.rssMb - memBefore.rssMb) * 100) / 100,
      notes: `${limits.vaultLarge} kayıtta ${limits.searchQueries} çok alanlı bulanık arama (toplam ${matchedTotal} eşleşme).`,
    });

    expect(matchedTotal).toBeGreaterThan(0);

    // Post-benchmark differential equivalence check against the reference
    // Brill & Moore Damerau–Levenshtein scorer (Turkish + typos + high Unicode).
    const refDl = (a: string, b: string): number => {
      if (a === b) return 0;
      if (!a.length) return b.length;
      if (!b.length) return a.length;
      const inf = a.length + b.length;
      const da: Record<string, number> = {};
      const d: number[][] = Array.from({ length: a.length + 2 }, () =>
        new Array<number>(b.length + 2).fill(0),
      );
      d[0]![0] = inf;
      for (let i = 0; i <= a.length; i += 1) {
        d[i + 1]![1] = i;
        d[i + 1]![0] = inf;
      }
      for (let j = 0; j <= b.length; j += 1) {
        d[1]![j + 1] = j;
        d[0]![j + 1] = inf;
      }
      for (let i = 1; i <= a.length; i += 1) {
        let db = 0;
        for (let j = 1; j <= b.length; j += 1) {
          const k = da[b[j - 1] ?? ''] ?? 0;
          const l = db;
          let cost = 1;
          if ((a[i - 1] ?? '') === (b[j - 1] ?? '')) {
            cost = 0;
            db = j;
          }
          d[i + 1]![j + 1] = Math.min(
            d[i]![j]! + cost,
            d[i + 1]![j]! + 1,
            d[i]![j + 1]! + 1,
            d[k]![l]! + (i - k - 1) + 1 + (j - l - 1),
          );
        }
        da[a[i - 1] ?? ''] = i;
      }
      return d[a.length + 1]![b.length + 1]!;
    };

    const refScoreField = (value: string, query: string) => {
      if (!value) return { score: 0, matchStart: -1, matchEnd: -1, matchedField: null };
      if (!query) return { score: 1, matchStart: 0, matchEnd: 0, matchedField: null };
      const haystack = normalizeForSearch(value);
      const needle = normalizeForSearch(query);
      if (!needle) return { score: 1, matchStart: 0, matchEnd: 0, matchedField: null };
      const idx = haystack.indexOf(needle);
      if (idx !== -1) {
        const prefixBonus = idx === 0 ? 25 : 0;
        const lengthBonus = Math.max(0, 10 - Math.floor(haystack.length / 8));
        return { score: 100 + prefixBonus + lengthBonus, matchStart: idx, matchEnd: idx + needle.length, matchedField: null };
      }
      let hi = 0;
      let isSub = true;
      for (let ni = 0; ni < needle.length; ni += 1) {
        const found = haystack.indexOf(needle.charAt(ni), hi);
        if (found === -1) { isSub = false; break; }
        hi = found + 1;
      }
      if (isSub) {
        const density = needle.length / Math.max(haystack.length, 1);
        return { score: 25 + Math.round(density * 30), matchStart: -1, matchEnd: -1, matchedField: null };
      }
      if (needle.length >= 3) {
        const win = Math.max(needle.length, 2);
        let bestSim = 0;
        let bestIdx = -1;
        for (let i = 0; i <= haystack.length - win; i += 1) {
          const dist = refDl(haystack.slice(i, i + win), needle);
          const sim = 1 - dist / Math.max(win, needle.length);
          if (sim > bestSim) {
            bestSim = sim;
            bestIdx = i;
          }
        }
        if (bestSim >= 0.55) {
          return { score: Math.round(bestSim * 20), matchStart: bestIdx, matchEnd: bestIdx + win, matchedField: null };
        }
      }
      return { score: 0, matchStart: -1, matchEnd: -1, matchedField: null };
    };

    const equivalenceCases: Array<[string, string]> = [
      ['zzgithbuz', 'githbu'],
      ['Ana sunucu yedekleme notları', 'suncu'],
      ['Kurumsal bankacılık ve EFT erişimi', 'bankacılık'],
      ['Türkçe karakter testi çğıöşü', 'çğıöşü'],
      ['zzzz Кириллица пароль', 'кириллиа'],
      ['メモ 日本語 パスワード管理', '日本吾'],
      ['unrelated ascii haystack', '日本語テスト'],
      ['a'.repeat(40) + 'githbu' + 'z'.repeat(40), 'github'],
      ['xxgithabxxgithbuxx', 'github'],
      ['no match at all here', 'xyzq'],
    ];

    for (const [value, query] of equivalenceCases) {
      expect(scoreField(value, query)).toEqual(refScoreField(value, query));
    }
  });
});
