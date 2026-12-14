#!/usr/bin/env node
'use strict';

/**
 * KalderaShield — Microsoft Store MSIX Packager
 *
 * Packages the compiled Windows `kalderashield.exe` binary and Store visual
 * assets into a Store-submittable `.msix` using Windows SDK `makeappx.exe`.
 *
 * Usage:
 *   node scripts/package-msix.cjs [--exe <path>] [--out <path>] [--sideload-test]
 *     [--identity <name>] [--publisher <CN=...>] [--display-name <name>]
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const TEMPLATE_PATH = path.join(ROOT, 'packaging', 'msix', 'AppxManifest.template.xml');
const CONFIG_PATH = path.join(ROOT, 'packaging', 'msix', 'msix.config.json');
const ICONS_DIR = path.join(ROOT, 'src-tauri', 'icons');
const STAGE_DIR = path.join(ROOT, '.tmp', 'msix-stage');
const OUT_DIR = path.join(ROOT, 'release-local', 'msix');

const REQUIRED_ICONS = [
  'StoreLogo.png',
  'Square44x44Logo.png',
  'Square71x71Logo.png',
  'Square150x150Logo.png',
];

// Microsoft unsigned-namespace OID for local developer sideload testing only.
const SIDELOAD_IDENTITY = {
  identityName: 'KalderaShield.LocalTest',
  publisher: 'CN=KalderaShieldLocalTest, OID.2.25.311729368913984317654407730594956997722=1',
  publisherDisplayName: 'KalderaShield Local Test',
};

function parseArgs(argv) {
  const args = { sideloadTest: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--sideload-test') args.sideloadTest = true;
    else if (token === '--exe' && argv[i + 1]) args.exe = argv[++i];
    else if (token === '--out' && argv[i + 1]) args.out = argv[++i];
    else if (token === '--identity' && argv[i + 1]) args.identity = argv[++i];
    else if (token === '--publisher' && argv[i + 1]) args.publisher = argv[++i];
    else if (token === '--display-name' && argv[i + 1]) args.displayName = argv[++i];
    else if (token === '--help' || token === '-h') args.help = true;
  }
  return args;
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function normalizeMsixVersion(rawVersion) {
  const parts = String(rawVersion)
    .trim()
    .split('.')
    .map((n) => Number.parseInt(n, 10));
  if (parts.length < 3 || parts.length > 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 65535)) {
    throw new Error(`Invalid package version for MSIX: "${rawVersion}"`);
  }
  while (parts.length < 4) parts.push(0);
  // Microsoft Store requires the 4th segment (Revision) to be 0 for Store submissions.
  parts[3] = 0;
  return parts.join('.');
}

function findMakeAppx() {
  if (process.env.MAKEAPPX_PATH && fs.existsSync(process.env.MAKEAPPX_PATH)) {
    return process.env.MAKEAPPX_PATH;
  }
  const kitsBin = 'C:\\Program Files (x86)\\Windows Kits\\10\\bin';
  if (fs.existsSync(kitsBin)) {
    const versions = fs
      .readdirSync(kitsBin, { withFileTypes: true })
      .filter((d) => d.isDirectory() && /^\d+\.\d+\.\d+\.\d+$/.test(d.name))
      .map((d) => d.name)
      .sort()
      .reverse();
    for (const ver of versions) {
      const candidate = path.join(kitsBin, ver, 'x64', 'makeappx.exe');
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

function resolveExecutable(explicitPath) {
  if (explicitPath) {
    const resolved = path.resolve(explicitPath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Explicit --exe binary not found or inaccessible: ${resolved}`);
    }
    return resolved;
  }

  const candidates = [
    'C:\\kalderashield-target\\release\\kalderashield.exe',
    path.join(ROOT, 'src-tauri', 'target', 'release', 'kalderashield.exe'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(
      'Usage: node scripts/package-msix.cjs [--exe <path>] [--out <path>] [--sideload-test] [--identity <name>] [--publisher <CN=...>] [--display-name <name>]'
    );
    process.exit(0);
  }

  if (process.platform !== 'win32') {
    console.error('ERROR: MSIX packaging requires Windows with Windows 10/11 SDK (makeappx.exe).');
    process.exit(1);
  }

  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const msixVersion = normalizeMsixVersion(pkg.version);
  const fileConfig = fs.existsSync(CONFIG_PATH) ? JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) : {};

  const identityName =
    args.identity ||
    process.env.MSIX_IDENTITY_NAME ||
    (args.sideloadTest ? SIDELOAD_IDENTITY.identityName : fileConfig.identityName);
  const publisher =
    args.publisher ||
    process.env.MSIX_PUBLISHER ||
    (args.sideloadTest ? SIDELOAD_IDENTITY.publisher : fileConfig.publisher);
  const publisherDisplayName =
    args.displayName ||
    process.env.MSIX_PUBLISHER_DISPLAY_NAME ||
    (args.sideloadTest ? SIDELOAD_IDENTITY.publisherDisplayName : fileConfig.publisherDisplayName);

  if (
    !args.sideloadTest &&
    (!identityName ||
      !publisher ||
      !publisherDisplayName ||
      identityName.includes('REPLACE_WITH_') ||
      publisher.includes('REPLACE_WITH_') ||
      publisherDisplayName.includes('REPLACE_WITH_'))
  ) {
    console.error(
      'ERROR: packaging/msix/msix.config.json still contains placeholder Partner Center identity values.\n' +
        'Fill in identityName, publisher, and publisherDisplayName from Microsoft Partner Center -> Product Identity,\n' +
        'or pass --sideload-test for a local unsigned developer test package.'
    );
    process.exit(1);
  }

  const exePath = resolveExecutable(args.exe);
  if (!exePath) {
    console.error(
      'ERROR: kalderashield.exe not found. Build the release binary first (e.g. `npx tauri build` or `cargo build --release --manifest-path src-tauri/Cargo.toml`) or pass `--exe <path>`.'
    );
    process.exit(1);
  }

  const makeappx = findMakeAppx();
  if (!makeappx) {
    console.error('ERROR: Windows SDK makeappx.exe not found under C:\\Program Files (x86)\\Windows Kits\\10\\bin.');
    process.exit(1);
  }

  fs.rmSync(STAGE_DIR, { recursive: true, force: true });
  const assetsDir = path.join(STAGE_DIR, 'Assets');
  fs.mkdirSync(assetsDir, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  fs.copyFileSync(exePath, path.join(STAGE_DIR, 'kalderashield.exe'));
  for (const icon of REQUIRED_ICONS) {
    const src = path.join(ICONS_DIR, icon);
    if (!fs.existsSync(src)) {
      console.error(`ERROR: Missing required Store icon: ${src}`);
      process.exit(1);
    }
    fs.copyFileSync(src, path.join(assetsDir, icon));
  }

  const template = fs.readFileSync(TEMPLATE_PATH, 'utf8');
  const renderedManifest = template
    .replace(/\{\{IDENTITY_NAME\}\}/g, escapeXml(identityName))
    .replace(/\{\{PUBLISHER\}\}/g, escapeXml(publisher))
    .replace(/\{\{PUBLISHER_DISPLAY_NAME\}\}/g, escapeXml(publisherDisplayName))
    .replace(/\{\{VERSION\}\}/g, escapeXml(msixVersion));

  if (/\{\{[A-Z_]+\}\}/.test(renderedManifest)) {
    throw new Error('Unresolved placeholder left in AppxManifest.xml');
  }
  fs.writeFileSync(path.join(STAGE_DIR, 'AppxManifest.xml'), renderedManifest, 'utf8');

  const suffix = args.sideloadTest ? '-sideload-test' : '-store';
  const outPath = args.out
    ? path.resolve(args.out)
    : path.join(OUT_DIR, `KalderaShield-${msixVersion}-x64${suffix}.msix`);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  console.log(`Packing MSIX (${msixVersion}) from ${exePath}...`);
  execFileSync(makeappx, ['pack', '/d', STAGE_DIR, '/p', outPath, '/o'], { stdio: 'inherit' });

  const bytes = fs.readFileSync(outPath);
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  console.log(`\nMSIX created: ${outPath}`);
  console.log(`Size: ${(bytes.length / (1024 * 1024)).toFixed(2)} MiB`);
  console.log(`SHA-256: ${sha256}`);
  if (args.sideloadTest) {
    console.log('\nLocal sideload test (elevated PowerShell):');
    console.log(`  Add-AppxPackage -Path "${outPath}" -AllowUnsigned`);
  } else {
    console.log('\nReady to upload to Microsoft Partner Center (Microsoft Store signs the package automatically).');
  }
}

main();
