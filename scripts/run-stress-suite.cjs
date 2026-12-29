#!/usr/bin/env node
'use strict';

/**
 * KalderaShield — Yalıtılmış Otomatik Stres Testi Çalıştırıcısı
 *
 * Gerçek kullanıcı kasasına veya Tauri masaüstü deposuna kesinlikle dokunmaz.
 * Tüm testler sentetik verilerle yalnızca bellekte çalışır ve raporları
 * gitignore'daki `release-local/stress-report/` klasörüne yazar.
 *
 * Kullanım:
 *   node scripts/run-stress-suite.cjs --profile=quick
 *   node scripts/run-stress-suite.cjs --profile=standard
 *   node scripts/run-stress-suite.cjs --profile=heavy
 *   node scripts/run-stress-suite.cjs --profile=standard --suite=attachments
 *   node scripts/run-stress-suite.cjs --help
 */

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const VALID_PROFILES = new Set(['quick', 'standard', 'heavy']);
const REPORT_DIR = path.join(ROOT, 'release-local', 'stress-report');
const SHARDS_DIR = path.join(REPORT_DIR, '.shards');
const VITEST_BIN = path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs');

function printHelp() {
  console.log(`KalderaShield — Yalıtılmış Stres Testi Paketi

Kullanım:
  npm run test:stress:quick    Hızlı kontrol (1.500 kayıt, 16 MB dosya, 250 döngü)
  npm run test:stress          Standart ağır yük (5.000 kayıt, 50 MB dosya, 1.000 döngü)
  npm run test:stress:heavy    Aşırı yük (10.000 kayıt, 250 MB dosya, 2.500 döngü)

Seçenekler:
  --profile=<quick|standard|heavy>   Yük seviyesini seçer (varsayılan: standard)
  --suite=<isim>                     Yalnızca adı eşleşen test dosyasını çalıştırır
                                     (ör. vault-scale, attachments, backup-import, session, psl)
  --help                             Bu yardım mesajını gösterir

Güvenlik:
  - Gerçek kullanıcı kasasına dokunmaz; tamamen sentetik bellek içi veri kullanır.
  - Raporlar git'e gönderilmeyen release-local/stress-report/ klasörüne yazılır.
`);
}

function parseArgs(argv) {
  let profile = 'standard';
  let suite = '';
  let help = false;

  for (const arg of argv) {
    if (arg === '--help' || arg === '-h') {
      help = true;
    } else if (arg.startsWith('--profile=')) {
      const value = arg.slice('--profile='.length).trim().toLowerCase();
      if (!VALID_PROFILES.has(value)) {
        console.error(`Geçersiz profil: "${value}". Kullanılabilir değerler: quick, standard, heavy.`);
        process.exit(1);
      }
      profile = value;
    } else if (arg.startsWith('--suite=')) {
      suite = arg.slice('--suite='.length).trim();
    } else {
      console.error(`Bilinmeyen argüman: "${arg}". Yardım için --help kullanın.`);
      process.exit(1);
    }
  }

  return { profile, suite, help };
}

function resetShardsDir() {
  fs.rmSync(SHARDS_DIR, { recursive: true, force: true });
  fs.mkdirSync(SHARDS_DIR, { recursive: true });
}

function collectShards() {
  if (!fs.existsSync(SHARDS_DIR)) {
    return [];
  }
  const files = fs.readdirSync(SHARDS_DIR).filter((name) => name.endsWith('.json')).sort();
  const entries = [];
  for (const file of files) {
    const raw = fs.readFileSync(path.join(SHARDS_DIR, file), 'utf8');
    entries.push(JSON.parse(raw));
  }
  return entries;
}

function formatLatency(latency) {
  if (!latency || typeof latency.p50Ms !== 'number') {
    return '—';
  }
  return `p50: ${latency.p50Ms} ms · p95: ${latency.p95Ms} ms · maks: ${latency.maxMs} ms`;
}

function formatMemory(entry) {
  if (!entry.memoryAfterMb || typeof entry.memoryAfterMb.rssMb !== 'number') {
    return '—';
  }
  const delta = typeof entry.memoryDeltaRssMb === 'number'
    ? ` (${entry.memoryDeltaRssMb >= 0 ? '+' : ''}${entry.memoryDeltaRssMb} MB)`
    : '';
  return `${entry.memoryAfterMb.rssMb} MB${delta}`;
}

function buildMarkdownReport(summary) {
  const rows = summary.metrics.map((entry) => {
    const statusText = entry.status === 'pass' ? 'GEÇTİ' : 'BAŞARISIZ';
    const throughput = entry.throughput || '—';
    const note = entry.notes || '';
    return `| \`${entry.suite}\` | \`${entry.scenario}\` | ${statusText} | ${entry.durationMs} ms | ${throughput} | ${formatLatency(entry.latency)} | ${formatMemory(entry)} | ${note} |`;
  });

  const machine = summary.environment;
  const lines = [
    '# KalderaShield — Yalıtılmış Stres Testi Raporu',
    '',
    `- **Tarih:** ${summary.generatedAt}`,
    `- **Profil:** \`${summary.profile}\``,
    `- **Sonuç:** ${summary.exitCode === 0 ? 'BAŞARILI (Tüm senaryolar geçti)' : 'HATA VAR (Detaylara bakın)'}`,
    `- **Ortam:** Node.js ${machine.nodeVersion} · ${machine.platform} (${machine.arch}) · ${machine.cpuCount} çekirdek · ${machine.totalMemoryGb} GB RAM`,
    `- **İzolasyon:** Sentetik bellek içi veri (gerçek kasa veya Tauri deposuna dokunulmadı)`,
    '',
    '## Senaryo Sonuçları',
    '',
    '| Paket | Senaryo | Durum | Süre | Hız / Kapasite | Gecikme | RSS Bellek | Not |',
    '|---|---|---|---:|---|---|---|---|',
    ...(rows.length > 0 ? rows : ['| — | — | Ölçüm dosyası üretilmedi | — | — | — | — | Vitest çıktısını kontrol edin |']),
    '',
    '## Nasıl Yorumlanır?',
    '',
    '- **p50 (Medyan):** İşlemlerin yarısının bu süreden daha kısa sürede tamamlandığını gösterir.',
    '- **p95:** En ağır %5’lik dilimin süresidir; gerçek kullanımda nadir takılmaları yakalamaya yarar.',
    '- **RSS Bellek (+Δ MB):** Senaryo sonrası işlem belleği ve başlangıca göre artışı gösterir; büyük dosyalarda geçici artış normaldir, döngü testinde sürekli tırmanma olmamalıdır.',
    '',
  ];
  return lines.join('\n');
}

function main() {
  const { profile, suite, help } = parseArgs(process.argv.slice(2));
  if (help) {
    printHelp();
    return;
  }

  if (!fs.existsSync(VITEST_BIN)) {
    console.error('Vitest bulunamadı. Önce `npm ci` çalıştırın.');
    process.exit(1);
  }

  resetShardsDir();

  const vitestArgs = [VITEST_BIN, 'run', '--config', 'vitest.stress.config.ts'];
  if (suite) {
    vitestArgs.push(suite);
  }

  console.log(`\n[KalderaShield Stres Testi] Profil: ${profile}${suite ? ` · Filtre: ${suite}` : ''}`);
  console.log('[İzolasyon] Yalnızca bellek içi sentetik veri kullanılıyor; gerçek kasaya dokunulmayacak.\n');

  const result = spawnSync(process.execPath, vitestArgs, {
    cwd: ROOT,
    stdio: 'inherit',
    env: {
      ...process.env,
      KS_STRESS_PROFILE: profile,
      KS_STRESS_REPORT_DIR: REPORT_DIR,
    },
  });

  const exitCode = typeof result.status === 'number' ? result.status : 1;
  const metrics = collectShards();
  const summary = {
    generatedAt: new Date().toISOString(),
    profile,
    suiteFilter: suite || null,
    exitCode,
    environment: {
      nodeVersion: process.version,
      platform: os.platform(),
      arch: os.arch(),
      cpuCount: os.cpus().length,
      totalMemoryGb: Math.round((os.totalmem() / (1024 * 1024 * 1024)) * 10) / 10,
    },
    metrics,
  };

  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const jsonPath = path.join(REPORT_DIR, 'stress-report.json');
  const mdPath = path.join(REPORT_DIR, 'STRESS_REPORT.md');
  fs.writeFileSync(jsonPath, JSON.stringify(summary, null, 2) + '\n', 'utf8');
  fs.writeFileSync(mdPath, buildMarkdownReport(summary), 'utf8');

  console.log(`\n[Rapor] Türkçe özet : ${path.relative(ROOT, mdPath)}`);
  console.log(`[Rapor] JSON çıktısı: ${path.relative(ROOT, jsonPath)}`);
  process.exit(exitCode);
}

main();
