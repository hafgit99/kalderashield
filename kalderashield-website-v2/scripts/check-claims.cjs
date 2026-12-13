#!/usr/bin/env node
'use strict';

/**
 * Verifies that the numbers the site publishes are the numbers the repository
 * has.
 *
 * The site is a password manager's front page, and its central claim is that
 * it publishes verifiable evidence rather than slogans. A test count that was
 * typed once and never checked is the opposite of that, so this is the gate:
 * it reads `site.config.json`, measures the suite with the same command the
 * release gates use (`vitest list --json --no-static-parse`, which expands
 * `it.each` tables the way a run does), counts the Rust tests in the tree, and
 * fails when the two disagree.
 *
 * Counting is limited to files `git ls-files` knows about, for the reason the v1
 * site learned the hard way: `vitest list` walks the working tree, so an
 * uncommitted test file would inflate a number CI can never reproduce.
 *
 * Usage:
 *   node kalderashield-website-v2/scripts/check-claims.cjs
 *   node kalderashield-website-v2/scripts/check-claims.cjs --print
 *
 * `--print` reports the measured values without failing, which is what you run
 * when a release changes them.
 */

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { config } = require('./site-config.cjs');

const ROOT = path.resolve(__dirname, '..');
const REPO = path.resolve(ROOT, '..');
const printOnly = process.argv.includes('--print');

function toPosix(p) {
  return p.replace(/\\/g, '/');
}

function trackedFiles() {
  return new Set(
    execFileSync('git', ['ls-files'], { cwd: REPO, encoding: 'utf8' })
      .split(/\r?\n/)
      .filter(Boolean)
      .map(toPosix)
  );
}

function listTests() {
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  let raw;
  try {
    raw = execFileSync(npx, ['vitest', 'list', '--json', '--no-static-parse'], {
      cwd: REPO,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: process.platform === 'win32',
      maxBuffer: 128 * 1024 * 1024,
    });
  } catch (err) {
    console.error('vitest list failed. Run `npm ci` first.');
    if (err.stdout) console.error(String(err.stdout).slice(-4000));
    process.exit(2);
  }
  try {
    return JSON.parse(raw);
  } catch (err) {
    console.error('vitest list did not return JSON:', err.message);
    process.exit(2);
  }
}

function countRustTests() {
  // Every crate in the workspace counts: src-tauri/src *and* the nested
  // src-tauri/pq-sig crate, which holds four of the 118. target/ is build
  // output and gen/android is generated Java/Kotlin, so neither is walked.
  const root = path.join(REPO, 'src-tauri');
  let count = 0;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'target' || entry.name === 'gen' || entry.name === 'node_modules') continue;
        walk(full);
        continue;
      }
      if (!entry.name.endsWith('.rs')) continue;
      const text = fs.readFileSync(full, 'utf8');
      count += (text.match(/#\[(?:tokio::)?test\]/g) || []).length;
    }
  };
  walk(root);
  return count;
}

const tracked = trackedFiles();
const listed = listTests();

const counted = listed.filter((t) => {
  const abs = path.resolve(REPO, String(t.file || ''));
  return tracked.has(toPosix(path.relative(REPO, abs)));
});

const files = new Set(counted.map((t) => toPosix(path.relative(REPO, path.resolve(REPO, String(t.file))))));
const fuzz = counted.filter((t) => /\.fuzz\.test\.[cm]?[jt]s$/.test(String(t.file))).length;

const measured = {
  tests: counted.length,
  testFiles: files.size,
  fuzzTests: fuzz,
  rustTests: countRustTests(),
};

console.log('Published claims vs measurements');
console.log('  claim            configured   measured');
for (const key of ['tests', 'testFiles', 'fuzzTests', 'rustTests']) {
  const claimed = config.claims[key];
  const actual = measured[key];
  const flag = claimed === actual ? '' : '  <-- MISMATCH';
  console.log(`  ${key.padEnd(16)} ${String(claimed).padStart(8)}   ${String(actual).padStart(8)}${flag}`);
}

const mismatches = Object.keys(measured).filter((k) => config.claims[k] !== measured[k]);

if (printOnly) {
  if (mismatches.length > 0) {
    console.log('\nUpdate site.config.json claims with the measured values:');
    console.log(JSON.stringify(measured, null, 2));
  }
  process.exit(0);
}

if (mismatches.length > 0) {
  console.error(`\nFAIL: site.config.json claims disagree with the suite (${mismatches.join(', ')}).`);
  console.error('Update site.config.json, then run scripts/build-v2.cjs.');
  process.exit(1);
}

console.log('\nPASS: published test claims match the suite.');
