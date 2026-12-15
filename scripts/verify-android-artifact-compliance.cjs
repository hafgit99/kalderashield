#!/usr/bin/env node
'use strict';

/**
 * Verifies built Android release artifacts in `release-local/android/` for:
 *  1. 16 KB ELF PT_LOAD alignment (p_align >= 16384) on all 64-bit .so libs
 *     (required by Google Play Store and modern Android 15/16 devices).
 *  2. Absence of Google Play's encrypted DEPENDENCY_INFO_BLOCK (0x504b4453)
 *     in APK Signing Block v2/v3 (required for clean F-Droid / Cronos scans).
 *  3. Presence of at least one Android App Bundle (.aab) when --require-aab is passed.
 *
 * Usage:
 *   node scripts/verify-android-artifact-compliance.cjs [--dir release-local/android] [--require-aab]
 */

const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');

const args = process.argv.slice(2);
const dirIdx = args.indexOf('--dir');
const artifactDir = path.resolve(dirIdx >= 0 && args[dirIdx + 1] ? args[dirIdx + 1] : 'release-local/android');
const requireAab = args.includes('--require-aab');

const APK_SIG_BLOCK_MAGIC = Buffer.from('APK Sig Block 42', 'ascii');
const DEPENDENCY_INFO_BLOCK_ID = 0x504b4453;
const MIN_64BIT_PAGE_ALIGN = 16384;

function hasDependencyInfoBlock(apkBuffer) {
  const magicIdx = apkBuffer.lastIndexOf(APK_SIG_BLOCK_MAGIC);
  if (magicIdx < 16) return false;

  const blockSizeFooter = Number(apkBuffer.readBigUInt64LE(magicIdx - 8));
  const blockStart = magicIdx + 16 - blockSizeFooter - 8;
  if (blockStart < 0 || blockStart + 8 > magicIdx - 8) return false;

  let offset = blockStart + 8; // skip leading uint64 size
  const pairsEnd = magicIdx - 8;
  while (offset + 12 <= pairsEnd) {
    const pairLen = Number(apkBuffer.readBigUInt64LE(offset));
    if (pairLen < 4 || offset + 8 + pairLen > pairsEnd) break;
    const id = apkBuffer.readUInt32LE(offset + 8);
    if (id === DEPENDENCY_INFO_BLOCK_ID) return true;
    offset += 8 + pairLen;
  }
  return false;
}

function checkElf64PageAlign(soBuffer) {
  if (soBuffer.length < 64) return null;
  if (soBuffer[0] !== 0x7f || soBuffer[1] !== 0x45 || soBuffer[2] !== 0x4c || soBuffer[3] !== 0x46) {
    return null;
  }
  const is64 = soBuffer[4] === 2;
  if (!is64) return null; // 32-bit ABIs (armeabi-v7a) use 4 KB pages

  const phoff = Number(soBuffer.readBigUInt64LE(32));
  const phentsize = soBuffer.readUInt16LE(54);
  const phnum = soBuffer.readUInt16LE(56);
  const aligns = [];
  for (let i = 0; i < phnum; i += 1) {
    const off = phoff + i * phentsize;
    if (off + 56 > soBuffer.length) break;
    const pType = soBuffer.readUInt32LE(off);
    if (pType === 1) {
      aligns.push(Number(soBuffer.readBigUInt64LE(off + 48)));
    }
  }
  return aligns.length > 0 ? Math.min(...aligns) : null;
}

if (!fs.existsSync(artifactDir)) {
  console.error(`FAIL: Android artifact directory not found: ${artifactDir}`);
  process.exit(1);
}

const files = fs.readdirSync(artifactDir).sort();
const apks = files.filter((f) => f.toLowerCase().endsWith('.apk'));
const aabs = files.filter((f) => f.toLowerCase().endsWith('.aab'));

const errors = [];

if (apks.length === 0) {
  errors.push(`No .apk files found in ${artifactDir}`);
}
if (requireAab && aabs.length === 0) {
  errors.push(`No .aab files found in ${artifactDir} (--require-aab)`);
}

let checked64BitLibs = 0;

for (const apkName of apks) {
  const apkPath = path.join(artifactDir, apkName);
  const buf = fs.readFileSync(apkPath);

  if (hasDependencyInfoBlock(buf)) {
    errors.push(`${apkName}: contains Google DEPENDENCY_INFO_BLOCK (0x504b4453); check dependenciesInfo in build.gradle.kts`);
  } else {
    console.log(`  [OK] ${apkName}: no DEPENDENCY_INFO_BLOCK`);
  }

  const zip = new AdmZip(apkPath);
  for (const entry of zip.getEntries()) {
    if (!entry.entryName.endsWith('.so')) continue;
    const minAlign = checkElf64PageAlign(entry.getData());
    if (minAlign === null) continue;
    checked64BitLibs += 1;
    if (minAlign < MIN_64BIT_PAGE_ALIGN) {
      errors.push(`${apkName} -> ${entry.entryName}: PT_LOAD p_align=${minAlign} (< ${MIN_64BIT_PAGE_ALIGN})`);
    } else {
      console.log(`  [OK] ${apkName} -> ${entry.entryName}: 16 KB aligned (p_align=${minAlign})`);
    }
  }
}

for (const aabName of aabs) {
  const sizeMiB = (fs.statSync(path.join(artifactDir, aabName)).size / (1024 * 1024)).toFixed(2);
  console.log(`  [OK] ${aabName}: Android App Bundle present (${sizeMiB} MiB)`);
}

if (apks.length > 0 && checked64BitLibs === 0) {
  errors.push('Expected at least one 64-bit native .so library across built APKs, found 0');
}

if (errors.length > 0) {
  console.error('\nAndroid artifact compliance check FAILED:');
  for (const err of errors) {
    console.error(`  [FAIL] ${err}`);
  }
  process.exit(1);
}

console.log(`\nPASS: Verified ${apks.length} APK(s), ${aabs.length} AAB(s), and ${checked64BitLibs} 64-bit native library alignment(s).`);
