import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { VaultItem } from '../../../src/types';
import { closeVaultSession } from '../../../src/lib/vaultSession';
import { clearImportedAesGcmKeyCache } from '../../../src/lib/webcrypto';

export type StressProfile = 'quick' | 'standard' | 'heavy';

export interface StressProfileLimits {
  vaultMedium: number;
  vaultLarge: number;
  encryptBatch: number;
  searchQueries: number;
  attachmentSizesMb: readonly number[];
  importItems: number;
  sessionCycles: number;
  totpBursts: number;
  recoveryBursts: number;
  pslLookups: number;
}

export const PROFILE_LIMITS: Record<StressProfile, StressProfileLimits> = {
  quick: {
    vaultMedium: 500,
    vaultLarge: 1_500,
    encryptBatch: 250,
    searchQueries: 40,
    attachmentSizesMb: [1, 5, 16],
    importItems: 1_000,
    sessionCycles: 250,
    totpBursts: 200,
    recoveryBursts: 100,
    pslLookups: 20_000,
  },
  standard: {
    vaultMedium: 1_000,
    vaultLarge: 5_000,
    encryptBatch: 750,
    searchQueries: 120,
    attachmentSizesMb: [1, 10, 50],
    importItems: 5_000,
    sessionCycles: 1_000,
    totpBursts: 1_000,
    recoveryBursts: 300,
    pslLookups: 100_000,
  },
  heavy: {
    vaultMedium: 2_500,
    vaultLarge: 10_000,
    encryptBatch: 1_500,
    searchQueries: 250,
    attachmentSizesMb: [10, 50, 150, 250],
    importItems: 10_000,
    sessionCycles: 2_500,
    totpBursts: 2_500,
    recoveryBursts: 600,
    pslLookups: 250_000,
  },
};

export interface MemorySnapshotMb {
  rssMb: number;
  heapUsedMb: number;
  externalMb: number;
  arrayBuffersMb: number;
}

export interface LatencyStatsMs {
  count: number;
  minMs: number;
  p50Ms: number;
  p95Ms: number;
  maxMs: number;
  avgMs: number;
}

export interface StressMetricEntry {
  suite: string;
  scenario: string;
  status: 'pass' | 'fail';
  durationMs: number;
  throughput?: string;
  latency?: LatencyStatsMs;
  memoryBeforeMb?: MemorySnapshotMb;
  memoryAfterMb?: MemorySnapshotMb;
  memoryDeltaRssMb?: number;
  notes?: string;
}

const DEFAULT_REPORT_DIR = resolve(process.cwd(), 'release-local', 'stress-report');

export function resolveStressProfile(): StressProfile {
  const raw = (process.env.KS_STRESS_PROFILE ?? 'standard').toLowerCase();
  if (raw === 'quick' || raw === 'standard' || raw === 'heavy') {
    return raw;
  }
  return 'standard';
}

export function getStressLimits(): { profile: StressProfile; limits: StressProfileLimits } {
  const profile = resolveStressProfile();
  return { profile, limits: PROFILE_LIMITS[profile] };
}

/**
 * Safety barrier: refuses to run if a real Tauri native runtime is detected
 * or if NODE_ENV looks like production.
 */
export function assertIsolatedStressEnvironment(): void {
  if ('__TAURI_INTERNALS__' in globalThis) {
    throw new Error('Stress test aborted: native Tauri runtime detected. Run only in an isolated sandbox.');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Stress test aborted: NODE_ENV must not be "production".');
  }
}

export function resetStressSession(): void {
  closeVaultSession(true);
  clearImportedAesGcmKeyCache();
}

export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CATEGORIES: readonly VaultItem['category'][] = ['login', 'card', 'passkey', 'identity', 'secure_note'];
const SAMPLE_DOMAINS = [
  'github.com',
  'accounts.google.com',
  'mail.proton.me',
  'e-devlet.gov.tr',
  'banka.com.tr',
  'portal.example.co.uk',
  'console.aws.amazon.com',
  'app.linear.app',
  'auth.mozilla.org',
  'docs.nextcloud.org',
];
const SAMPLE_TITLES = [
  'GitHub Üretim Hesabı',
  'E-Devlet Kapısı Girişi',
  'Şirket Bankacılığı Kartı',
  'ProtonMail Güvenlik Anahtarı',
  'SSH Sunucu Erişim Notu',
  'Bulut Yedekleme Paneli',
  'Çevrimiçi Ödeme Cüzdanı',
  'Pasaport & Kimlik Bilgisi',
];

export function generateSyntheticVaultItems(count: number, seed = 0x57a355): VaultItem[] {
  const rng = createSeededRng(seed);
  const items: VaultItem[] = new Array<VaultItem>(count);
  const baseTime = Date.parse('2026-01-01T00:00:00.000Z');

  for (let i = 0; i < count; i++) {
    const category = CATEGORIES[i % CATEGORIES.length] ?? 'login';
    const domain = SAMPLE_DOMAINS[Math.floor(rng() * SAMPLE_DOMAINS.length)] ?? 'example.com';
    const titleBase = SAMPLE_TITLES[i % SAMPLE_TITLES.length] ?? 'Synthetic Item';
    const stamp = new Date(baseTime + i * 60_000).toISOString();

    items[i] = {
      id: `stress-item-${String(i).padStart(6, '0')}`,
      title: `${titleBase} #${i + 1}`,
      username: `user_${i}@${domain}`,
      password: `Str3ss!${i.toString(36)}-${Math.floor(rng() * 9_999_999).toString(16)}`,
      url: `https://${domain}/login?ref=${i}`,
      notes: `Sentetik stres testi kaydı ${i + 1}. Türkçe karakter testi: çğıöşü ÇĞİÖŞÜ. Etiket: otomasyon.`,
      createdAt: stamp,
      updatedAt: stamp,
      category,
      favorite: i % 11 === 0,
      tags: [`grup-${i % 12}`, i % 2 === 0 ? 'onemli' : 'arsiv'],
    };
  }

  return items;
}

/**
 * Generates a deterministic non-zero binary payload quickly by stamping a
 * 64 KB repeating pattern across the full buffer (creates 250 MB in <100 ms).
 */
export function createDeterministicBuffer(sizeBytes: number): ArrayBuffer {
  const buffer = new ArrayBuffer(sizeBytes);
  const view = new Uint8Array(buffer);
  const chunkSize = 64 * 1024;
  const seedChunk = new Uint8Array(Math.min(chunkSize, sizeBytes));
  for (let i = 0; i < seedChunk.length; i++) {
    seedChunk[i] = (i * 31 + 17) & 0xff;
  }
  for (let offset = 0; offset < sizeBytes; offset += chunkSize) {
    const remaining = sizeBytes - offset;
    if (remaining >= seedChunk.length) {
      view.set(seedChunk, offset);
    } else {
      view.set(seedChunk.subarray(0, remaining), offset);
    }
  }
  return buffer;
}

function roundMb(bytes: number): number {
  return Math.round((bytes / (1024 * 1024)) * 100) / 100;
}

export function captureMemoryMb(): MemorySnapshotMb {
  const usage = process.memoryUsage();
  return {
    rssMb: roundMb(usage.rss),
    heapUsedMb: roundMb(usage.heapUsed),
    externalMb: roundMb(usage.external),
    arrayBuffersMb: roundMb(usage.arrayBuffers),
  };
}

function roundMs(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeLatencyStats(samplesMs: readonly number[]): LatencyStatsMs {
  if (samplesMs.length === 0) {
    return { count: 0, minMs: 0, p50Ms: 0, p95Ms: 0, maxMs: 0, avgMs: 0 };
  }
  const sorted = [...samplesMs].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, value) => acc + value, 0);
  const p50Index = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.5));
  const p95Index = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  return {
    count: sorted.length,
    minMs: roundMs(sorted[0] ?? 0),
    p50Ms: roundMs(sorted[p50Index] ?? 0),
    p95Ms: roundMs(sorted[p95Index] ?? 0),
    maxMs: roundMs(sorted[sorted.length - 1] ?? 0),
    avgMs: roundMs(sum / sorted.length),
  };
}

export function recordStressMetric(entry: StressMetricEntry): void {
  const reportRoot = process.env.KS_STRESS_REPORT_DIR
    ? resolve(process.env.KS_STRESS_REPORT_DIR)
    : DEFAULT_REPORT_DIR;
  const shardsDir = join(reportRoot, '.shards');
  mkdirSync(shardsDir, { recursive: true });
  const safeName = `${entry.suite}-${entry.scenario}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const outPath = join(shardsDir, `${safeName}.json`);
  writeFileSync(outPath, JSON.stringify(entry, null, 2), 'utf8');
}
