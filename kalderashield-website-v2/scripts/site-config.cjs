'use strict';

/**
 * The single source of truth for the facts the site publishes.
 *
 * Why this exists: the version used to be written by hand in four templates,
 * the test count in two, and the domain in two more. site.config.json was
 * committed but nothing read it. A release therefore meant remembering every
 * copy, and the only thing that caught a missed copy was a reader noticing.
 *
 * Everything that is not page copy now comes from here:
 *   - the canonical/OG origin (domain)
 *   - the desktop and extension versions printed in the footer, the hero
 *     badge, the download page and llms.txt
 *   - the unit-test and test-file counts in the hero metrics
 *
 * `scripts/check-v2.cjs` re-reads the generated pages and fails when a number
 * here and the published copy disagree, and `scripts/check-claims.cjs`
 * compares the test counts against the suite that actually runs.
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));

function siteOrigin() {
  return `https://${config.domain}`;
}

/** Formats 2611 as "2,611" the way the English pages print it. */
function formatCount(value) {
  return Number(value).toLocaleString('en-US');
}

/**
 * Substitutes the published facts into rendered HTML.
 *
 * The dictionaries name the version in 114 places ("Download v7.1.11", the
 * footer, the CTA buttons in twelve languages) and the test counts in six.
 * Editing all of them on every release is how one of them gets missed, so the
 * copy carries `{{VERSION}}` / `{{TESTCOUNT}}` and this is the only code that
 * knows what those mean. A placeholder that survives to the output means a
 * typo in the placeholder name, and check-v2.cjs fails on it.
 */
function applyClaims(text) {
  return String(text)
    .replace(/\{\{VERSION\}\}/g, config.release.desktop)
    .replace(/\{\{EXT_VERSION\}\}/g, config.release.extension)
    .replace(/\{\{TESTCOUNT\}\}/g, formatCount(config.claims.tests))
    .replace(/\{\{RUSTTESTS\}\}/g, String(config.claims.rustTests))
    .replace(/\{\{FUZZTESTS\}\}/g, String(config.claims.fuzzTests))
    .replace(/\{\{COVERAGE\}\}/g, String(config.claims.lineCoverage));
}

module.exports = { config, siteOrigin, formatCount, applyClaims, ROOT };
