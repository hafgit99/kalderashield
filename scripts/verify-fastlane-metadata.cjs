#!/usr/bin/env node
'use strict';

/**
 * Validates Fastlane Android metadata under `fastlane/metadata/android/`
 * against F-Droid, IzzyOnDroid, and Google Play strict limits.
 *
 * Usage:
 *   node scripts/verify-fastlane-metadata.cjs
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const FASTLANE_ROOT = path.join(ROOT, 'fastlane', 'metadata', 'android');

const REQUIRED_LOCALES = ['en-US', 'tr-TR'];
const LIMITS = {
  title: 30,
  shortDescription: 80,
  fullDescription: 4000,
  changelog: 500,
  maxImageBytes: 1500 * 1024,
};

const errors = [];
const info = [];

function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 24) return null;
  const sig = buf.subarray(0, 8);
  const expected = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!sig.equals(expected)) return null;
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bytes: buf.length,
  };
}

function checkText(filePath, label, maxLen) {
  if (!fs.existsSync(filePath)) {
    errors.push(`Missing required file: ${path.relative(ROOT, filePath)}`);
    return;
  }
  const text = fs.readFileSync(filePath, 'utf8').trim();
  if (!text) {
    errors.push(`Empty file: ${path.relative(ROOT, filePath)}`);
    return;
  }
  const charLen = [...text].length;
  if (charLen > maxLen) {
    errors.push(`${path.relative(ROOT, filePath)} (${label}): ${charLen} chars exceeds limit of ${maxLen}`);
  } else {
    info.push(`${path.relative(ROOT, filePath)}: ${charLen}/${maxLen} chars`);
  }
}

function checkLocale(locale) {
  const localeDir = path.join(FASTLANE_ROOT, locale);
  if (!fs.existsSync(localeDir)) {
    errors.push(`Missing locale directory: ${path.relative(ROOT, localeDir)}`);
    return;
  }

  checkText(path.join(localeDir, 'title.txt'), 'title', LIMITS.title);
  checkText(path.join(localeDir, 'short_description.txt'), 'short_description', LIMITS.shortDescription);
  checkText(path.join(localeDir, 'full_description.txt'), 'full_description', LIMITS.fullDescription);

  const changelogsDir = path.join(localeDir, 'changelogs');
  if (!fs.existsSync(changelogsDir)) {
    errors.push(`Missing changelogs directory: ${path.relative(ROOT, changelogsDir)}`);
  } else {
    const entries = fs.readdirSync(changelogsDir).filter((f) => /^\d+\.txt$/.test(f));
    if (entries.length === 0) {
      errors.push(`No numeric <versionCode>.txt changelog in ${path.relative(ROOT, changelogsDir)}`);
    }
    for (const file of entries) {
      checkText(path.join(changelogsDir, file), `changelog ${file}`, LIMITS.changelog);
    }
  }
}

function checkPrimaryImages() {
  const imagesDir = path.join(FASTLANE_ROOT, 'en-US', 'images');

  const iconPath = path.join(imagesDir, 'icon.png');
  if (!fs.existsSync(iconPath)) {
    errors.push(`Missing icon: ${path.relative(ROOT, iconPath)}`);
  } else {
    const dims = readPngDimensions(iconPath);
    if (!dims) {
      errors.push(`Invalid PNG header: ${path.relative(ROOT, iconPath)}`);
    } else {
      if (dims.width !== 512 || dims.height !== 512) {
        errors.push(`icon.png must be 512x512, got ${dims.width}x${dims.height}`);
      }
      if (dims.bytes > LIMITS.maxImageBytes) {
        errors.push(`icon.png exceeds max size (${dims.bytes} bytes)`);
      }
      info.push(`icon.png: ${dims.width}x${dims.height} (${(dims.bytes / 1024).toFixed(1)} KiB)`);
    }
  }

  const fgPath = path.join(imagesDir, 'featureGraphic.png');
  if (!fs.existsSync(fgPath)) {
    errors.push(`Missing featureGraphic: ${path.relative(ROOT, fgPath)}`);
  } else {
    const dims = readPngDimensions(fgPath);
    if (!dims) {
      errors.push(`Invalid PNG header: ${path.relative(ROOT, fgPath)}`);
    } else {
      if (dims.width !== 1024 || dims.height !== 500) {
        errors.push(`featureGraphic.png must be 1024x500, got ${dims.width}x${dims.height}`);
      }
      if (dims.bytes > LIMITS.maxImageBytes) {
        errors.push(`featureGraphic.png exceeds max size (${dims.bytes} bytes)`);
      }
      info.push(`featureGraphic.png: ${dims.width}x${dims.height} (${(dims.bytes / 1024).toFixed(1)} KiB)`);
    }
  }

  const shotsDir = path.join(imagesDir, 'phoneScreenshots');
  if (!fs.existsSync(shotsDir)) {
    errors.push(`Missing phoneScreenshots directory: ${path.relative(ROOT, shotsDir)}`);
    return;
  }

  const shots = fs.readdirSync(shotsDir).filter((f) => f.toLowerCase().endsWith('.png')).sort();
  if (shots.length < 2) {
    errors.push(`Expected at least 2 phone screenshots in ${path.relative(ROOT, shotsDir)}, found ${shots.length}`);
  }
  for (const shot of shots) {
    const shotPath = path.join(shotsDir, shot);
    const dims = readPngDimensions(shotPath);
    if (!dims) {
      errors.push(`Invalid PNG header: ${path.relative(ROOT, shotPath)}`);
      continue;
    }
    if (dims.width < 320 || dims.height < 480) {
      errors.push(`${shot}: resolution ${dims.width}x${dims.height} is too small for store listing`);
    }
    const aspect = Math.max(dims.width / dims.height, dims.height / dims.width);
    if (aspect > 2.01) {
      errors.push(`${shot}: aspect ratio ${aspect.toFixed(2)}:1 exceeds 2:1 store limit (use 9:16 e.g. 1080x1920)`);
    }
    if (dims.bytes > LIMITS.maxImageBytes) {
      errors.push(`${shot}: ${(dims.bytes / 1024).toFixed(1)} KiB exceeds limit`);
    }
    info.push(`phoneScreenshots/${shot}: ${dims.width}x${dims.height} (${(dims.bytes / 1024).toFixed(1)} KiB)`);
  }
}

for (const locale of REQUIRED_LOCALES) {
  checkLocale(locale);
}
checkPrimaryImages();

for (const line of info) {
  console.log(`  [OK] ${line}`);
}

if (errors.length > 0) {
  console.error('\nFastlane metadata verification FAILED:');
  for (const err of errors) {
    console.error(`  [FAIL] ${err}`);
  }
  process.exit(1);
}

console.log('\nPASS: Fastlane Android metadata verified for F-Droid, IzzyOnDroid, and Google Play.');
