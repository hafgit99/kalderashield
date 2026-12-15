const fs = require('fs');
const path = require('path');
const { normalizeVersion, readJson, pass, failExit: fail } = require('./release-utils.cjs');

const repoRoot = path.resolve(__dirname, '..');
const packageJsonPath = path.join(repoRoot, 'package.json');
const tauriConfigPath = path.join(repoRoot, 'src-tauri', 'tauri.conf.json');
const cargoTomlPath = path.join(repoRoot, 'src-tauri', 'Cargo.toml');
const cargoLockPath = path.join(repoRoot, 'src-tauri', 'Cargo.lock');

function readCargoPackageVersion(file) {
  const contents = fs.readFileSync(file, 'utf8');
  const packageSection = contents.match(/\[package\]([\s\S]*?)(?:\n\[|$)/);
  if (!packageSection) return null;
  return packageSection[1].match(/(?:^|\n)version\s*=\s*"([^"]+)"/)?.[1] || null;
}

function readCargoLockPackageVersion(file, packageName) {
  const contents = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const packageSections = contents.split(/\n\[\[package\]\]\n/g);
  for (const section of packageSections) {
    const name = section.match(/(?:^|\n)name\s*=\s*"([^"]+)"/)?.[1];
    if (name !== packageName) continue;
    return section.match(/(?:^|\n)version\s*=\s*"([^"]+)"/)?.[1] || null;
  }
  return null;
}

const packageJson = readJson(packageJsonPath);
const tauriConfig = readJson(tauriConfigPath);
const packageVersion = packageJson.version;
const tauriVersion = tauriConfig.version;
const cargoTomlVersion = readCargoPackageVersion(cargoTomlPath);
const cargoLockVersion = readCargoLockPackageVersion(cargoLockPath, 'kalderashield');

const versions = [
  ['package.json', packageVersion],
  ['tauri.conf.json', tauriVersion],
  ['Cargo.toml', cargoTomlVersion],
  ['Cargo.lock', cargoLockVersion],
];

console.log('Desktop version consistency');
for (const [label, version] of versions) {
  console.log('  ' + label + ': ' + (version || '<missing>') + ' -> ' + normalizeVersion(version));
}

const missing = versions.filter(([, version]) => !version).map(([label]) => label);
if (missing.length > 0) {
  fail('missing version values: ' + missing.join(', '));
}

const normalized = versions.map(([label, version]) => [label, normalizeVersion(version)]);
const unique = new Set(normalized.map(([, version]) => version));
if (unique.size === 1) {
  pass('normalized desktop versions match (' + normalized[0][1] + ')');
} else {
  fail('normalized desktop versions differ: ' + normalized.map(([label, version]) => label + '=' + version).join(', '));
}

if (/^\d+\.\d+\.\d+(?:\.\d+)?$/.test(packageVersion || '')) {
  pass('package.json version uses numeric release format');
} else {
  fail('package.json version must use numeric release format');
}

// Tauri CLI refuses to build desktop/Android releases if @tauri-apps/api or
// @tauri-apps/cli is on a different major.minor than the Rust `tauri` crate.
// Check lockfiles directly so PR CI catches Dependabot drift before release day.
function majorMinor(version) {
  const match = String(version || '').match(/(\d+)\.(\d+)/);
  return match ? `${match[1]}.${match[2]}` : null;
}

const packageLockPath = path.join(repoRoot, 'package-lock.json');
const packageLock = fs.existsSync(packageLockPath) ? readJson(packageLockPath) : null;
const rustTauriCrateVersion = readCargoLockPackageVersion(cargoLockPath, 'tauri');
const npmTauriApiVersion =
  packageLock?.packages?.['node_modules/@tauri-apps/api']?.version ||
  packageJson?.dependencies?.['@tauri-apps/api'] ||
  null;
const npmTauriCliVersion =
  packageLock?.packages?.['node_modules/@tauri-apps/cli']?.version ||
  packageJson?.devDependencies?.['@tauri-apps/cli'] ||
  null;

const rustTauriMm = majorMinor(rustTauriCrateVersion);
const apiTauriMm = majorMinor(npmTauriApiVersion);
const cliTauriMm = majorMinor(npmTauriCliVersion);

console.log('Tauri npm/Rust major.minor parity');
console.log(`  Rust tauri crate: ${rustTauriCrateVersion || '<missing>'}`);
console.log(`  @tauri-apps/api:  ${npmTauriApiVersion || '<missing>'}`);
console.log(`  @tauri-apps/cli:  ${npmTauriCliVersion || '<missing>'}`);

if (!rustTauriMm || !apiTauriMm || !cliTauriMm) {
  fail('could not resolve Tauri versions from Cargo.lock and package-lock.json');
}
if (rustTauriMm !== apiTauriMm || rustTauriMm !== cliTauriMm) {
  fail(
    `Tauri major.minor mismatch: rust tauri=${rustTauriCrateVersion}, @tauri-apps/api=${npmTauriApiVersion}, @tauri-apps/cli=${npmTauriCliVersion}. Keep npm and Rust Tauri on the same major.minor.`,
  );
}
pass(`Tauri npm/Rust major.minor parity matches (${rustTauriMm}.x)`);
