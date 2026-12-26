#!/usr/bin/env node
'use strict';

/**
 * KalderaShield v2 — security, SEO and 12-locale gates.
 *
 * Each step prints PASS only when it recorded no failure of its own, and the
 * script exits non-zero if any step did. The previous version printed the PASS
 * lines unconditionally, so a run with six failures still read as a wall of
 * green with the real errors buried above it.
 *
 * What is verified:
 *   1. JS syntax, zero inline-style mutation, no stray claim placeholders
 *   2. Apache-2.0 accuracy everywhere, zero GPL references
 *   3. English root "/", Turkish "/tr/", Arabic RTL, no stale "/en/"
 *   4. SEO: keywords, robots, og:locale, x-default, 13 hreflang, JSON-LD @graph
 *   5. Link security: every target="_blank" carries noopener noreferrer
 *   6. sitemap: 108 URLs, no <lastmod>, generated redirect block is current
 *   7. Live HTTP: every local URL 200 (the untracked promo mp4 is probed when
 *      present and noted when absent), 404 is the styled page, and the
 *      hardened headers are actually sent
 *   8. The published facts (version, test count) come from site.config.json
 *   9. v1's 288 URLs either still resolve or redirect to a page v2 has
 *  10. Every in-page #anchor resolves to an id that exists, on this page or the
 *      one it points at
 *  11. v1's working tree is untouched (skipped once v1 is removed)
 */

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn, execFileSync } = require('node:child_process');
const { LOCALE_ORDER, localePath } = require('../i18n/locales.cjs');
const { config, siteOrigin } = require('./site-config.cjs');
const { mapPath, nginxRedirects } = require('./legacy-redirects.cjs');

const ROOT = path.resolve(__dirname, '..');
const DOMAIN = siteOrigin();
const V1_ROOT = path.resolve(ROOT, '..', 'kalderashield-website');

/* The domain is interpolated into `new RegExp(...)` in two places below. `\.` is
 * not enough: a backslash in the input would survive as an escape character,
 * and `-` or `[` would still change the meaning of the pattern. Escaping the
 * whole metacharacter set (backslash first) is the only spelling that keeps a
 * literal string literal. */
function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/* Every local URL the build produced, keyed by the form a page can link to:
 * `/assets/css/base.css` maps to itself, `/tr/urun/` and `/tr/urun` map to the
 * directory form of `index.html`.
 *
 * Why a map instead of probing the strings found in the HTML: a link is a piece
 * of file content, and handing that string to an HTTP client is, structurally,
 * "file data in an outbound request" -- which is what js/file-access-to-http
 * reports, correctly, because it cannot see that the destination is the preview
 * server this script just started. Looking each link up is also the stronger
 * check: a link to a path the build never produced fails here, by name, instead
 * of surfacing as an HTTP 404 later. What reaches `http.request` is a value
 * from this map (a directory listing), never a substring of a page.
 */
function buildSiteUrlMap() {
  const map = new Map();

  function walk(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const urlPath = '/' + path.relative(ROOT, full).split(path.sep).join('/');
        map.set(urlPath, urlPath);
        if (urlPath.endsWith('/index.html')) {
          const directoryUrl = urlPath.slice(0, -'index.html'.length);
          map.set(directoryUrl, directoryUrl);
          if (directoryUrl !== '/') map.set(directoryUrl.slice(0, -1), directoryUrl);
        }
      }
    }
  }

  walk(ROOT);
  return map;
}

const SITE_URLS = buildSiteUrlMap();

const ROUTES = [
  { routePath: '/', relFile: 'index.html' },
  { routePath: '/urun/', relFile: 'urun/index.html' },
  { routePath: '/guvenlik/', relFile: 'guvenlik/index.html' },
  { routePath: '/eklenti/', relFile: 'eklenti/index.html' },
  { routePath: '/download/', relFile: 'download/index.html' },
  { routePath: '/sss/', relFile: 'sss/index.html' },
  { routePath: '/privacy.html', relFile: 'privacy.html' },
  { routePath: '/terms.html', relFile: 'terms.html' },
  { routePath: '/code-signing-policy.html', relFile: 'code-signing-policy.html' },
];

let failures = 0;

function fail(msg) {
  console.error('  FAIL:', msg);
  failures += 1;
}

/** Runs one step and prints PASS only if the step added no failures. */
function step(label, fn) {
  const before = failures;
  fn();
  if (failures === before) {
    console.log(`PASS ${label}`);
  } else {
    console.error(`FAIL ${label} — ${failures - before} error(s)`);
  }
}

// ---------------------------------------------------------------- 1. syntax ---
step('[1/10] JS syntax, inline styles, claim placeholders', () => {
  const jsTargets = [
    'assets/js/app.js',
    'assets/js/crypto-lab.js',
    'preview.cjs',
    'i18n/locales.cjs',
    'i18n/locales-core.cjs',
    'i18n/locales-ext.cjs',
    'i18n/macos-strings.cjs',
    'i18n/attachments-strings.cjs',
    'templates/layout.cjs',
    'templates/render-attachments-3d.cjs',
    'templates/render-home.cjs',
    'templates/render-pages.cjs',
    'scripts/build-v2.cjs',
    'scripts/check-v2.cjs',
    'scripts/check-claims.cjs',
    'scripts/build-redirects.cjs',
    'scripts/legacy-redirects.cjs',
    'scripts/site-config.cjs',
  ];

  for (const rel of jsTargets) {
    const full = path.join(ROOT, rel);
    try {
      execFileSync(process.execPath, ['--check', full], { stdio: 'pipe' });
    } catch (err) {
      fail(`JS syntax error in ${rel}: ${err.message}`);
    }
    if (rel.startsWith('assets/js/')) {
      const src = fs.readFileSync(full, 'utf8');
      if (/\.style\s*\./.test(src) || /setAttribute\(\s*['"]style['"]/.test(src)) {
        fail(`Inline style mutation in ${rel}`);
      }
    }
  }

  const labJs = fs.readFileSync(path.join(ROOT, 'assets/js/crypto-lab.js'), 'utf8');
  // Strip comments first: the file explains *why* there is no Math.random
  // fallback, and that explanation must not trip the check that enforces it.
  const labCode = labJs.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  if (/Math\.random\s*\(/.test(labCode)) {
    fail('crypto-lab.js falls back to Math.random()');
  }

  if (fs.existsSync(path.join(ROOT, 'en'))) {
    fail('Stale kalderashield-website-v2/en directory still exists (English is now root /)');
  }
});

// ------------------------------------------------------------- 2-5. HTML audit ---
const urlsToProbe = new Set([
  '/robots.txt',
  '/sitemap.xml',
  '/site.webmanifest',
  '/install.sh',
  '/llms.txt',
  '/.well-known/security.txt',
]);

let htmlChecked = 0;
let rtlCount = 0;
let blankLinksChecked = 0;

/* Anchors are checked after every page is known: `href="/tr/#foo"` can only be
 * resolved once the target page's ids have been collected. */
const pageIds = new Map();
const pageAnchors = new Map();

function auditHtmlFile(relFile, expectedLang, routePath, is404) {
  const full = path.join(ROOT, relFile);
  if (!fs.existsSync(full)) {
    fail(`Missing generated page: ${relFile}`);
    return;
  }
  const html = fs.readFileSync(full, 'utf8');
  htmlChecked += 1;

  pageIds.set(relFile, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  pageAnchors.set(relFile, [...html.matchAll(/href="([^"#]*#[^"]+)"/g)].map((m) => m[1]));

  if (/\bGPL\b|gpl-3\.0/i.test(html)) fail(`Stale GPL license reference in ${relFile}`);
  if (/security@kalderashield\.com/i.test(html)) fail(`Non-existent security@kalderashield.com in ${relFile}`);
  if (/\/security\/code-scanning\b/i.test(html)) fail(`Maintainer-only /security/code-scanning URL (404 for public visitors) in ${relFile}`);
  if (!/Apache-2\.0|Apache License/i.test(html) && !is404) fail(`Missing Apache-2.0 reference in ${relFile}`);

  // A placeholder that survived to the output means a typo in its name.
  const leftover = html.match(/\{\{[A-Z_]+\}\}/g);
  if (leftover) fail(`Unresolved claim placeholder in ${relFile}: ${[...new Set(leftover)].join(', ')}`);

  if (routePath === '/privacy.html' || routePath === '/terms.html') {
    const h2Count = (html.match(/<h2>/g) || []).length;
    if (h2Count < 8) fail(`Legal page ${relFile} expected >=8 localized sections, found ${h2Count}`);
  }
  if (routePath === '/code-signing-policy.html') {
    const h2Count = (html.match(/<h2>/g) || []).length;
    if (h2Count < 6) fail(`Signing policy ${relFile} expected >=6 localized sections, found ${h2Count}`);
  }
  if (/\sstyle\s*=\s*["']/.test(html)) fail(`Inline style attribute in ${relFile}`);
  if (/ext-autofill\.webp/.test(html)) fail(`Deprecated ext-autofill.webp referenced in ${relFile}`);
  // A host match written as a regex is the pattern CodeQL warns about: without
  // an anchor, `evil-fonts.googleapis.com.attacker.test` matches. These are
  // hostnames, not patterns, so compare whole strings.
  const thirdPartyCdnHosts = [
    'fonts.googleapis.com',
    'cdn.jsdelivr.net',
    'unpkg.com',
    'cdnjs.cloudflare.com',
  ];
  const lowerHtml = html.toLowerCase();
  const cdnHit = thirdPartyCdnHosts.find((host) => lowerHtml.includes(host));
  if (cdnHit) {
    fail(`Third-party CDN reference in ${relFile}: ${cdnHit}`);
  }

  const blankRe = /<a\b[^>]*target="_blank"[^>]*>/g;
  let bm;
  while ((bm = blankRe.exec(html)) !== null) {
    blankLinksChecked += 1;
    if (!/rel="[^"]*noopener[^"]*noreferrer[^"]*"/.test(bm[0])) {
      fail(`target="_blank" without rel="noopener noreferrer" in ${relFile}: ${bm[0]}`);
    }
  }

  if (expectedLang === 'ar') {
    if (!/<html lang="ar" dir="rtl"/.test(html)) fail(`Arabic page missing dir="rtl": ${relFile}`);
    else rtlCount += 1;
  } else if (!new RegExp(`<html lang="${expectedLang}" dir="ltr"`).test(html)) {
    fail(`Unexpected lang/dir on ${relFile}`);
  }

  if (!/<meta name="keywords" content="[^"]{30,}">/.test(html)) fail(`Missing/short keywords meta in ${relFile}`);
  if (!/<meta property="og:locale" content="[a-z]{2}_[A-Z]{2}">/.test(html)) fail(`Missing og:locale in ${relFile}`);
  if (!new RegExp(`<meta property="og:url" content="${escapeRegExp(DOMAIN)}/`).test(html)) {
    fail(`Missing/incorrect og:url in ${relFile}`);
  }
  if (!/<meta name="twitter:title" content="[^"]+">/.test(html)) fail(`Missing twitter:title in ${relFile}`);

  if (is404) {
    if (!/<meta name="robots" content="noindex, follow">/.test(html)) fail('404.html must have noindex, follow');
  } else {
    if (!/<meta name="robots" content="index, follow/.test(html)) fail(`Missing index, follow robots in ${relFile}`);

    if (!html.includes(`data-site-version="${config.release.desktop}"`)) {
      fail(`data-site-version != ${config.release.desktop} in ${relFile}`);
    }
    if (!html.includes(`v${config.release.desktop}`)) {
      fail(`Released version v${config.release.desktop} missing from ${relFile}`);
    }

    const hreflangMatches = html.match(/rel="alternate" hreflang="/g) || [];
    if (hreflangMatches.length !== LOCALE_ORDER.length + 1) {
      fail(`Expected ${LOCALE_ORDER.length + 1} hreflang links in ${relFile}, got ${hreflangMatches.length}`);
    }
    const expectedXDefault = `hreflang="x-default" href="${DOMAIN}${routePath}"`;
    if (!html.includes(expectedXDefault)) {
      fail(`x-default mismatch in ${relFile}: expected ${expectedXDefault}`);
    }
  }

  const ldRe = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  const ldm = ldRe.exec(html);
  if (!ldm) {
    fail(`No JSON-LD in ${relFile}`);
  } else {
    try {
      const obj = JSON.parse(ldm[1]);
      if (obj['@context'] !== 'https://schema.org' || !Array.isArray(obj['@graph'])) {
        fail(`Invalid JSON-LD @graph in ${relFile}`);
      } else {
        const types = new Set(obj['@graph'].map((n) => n['@type']));
        if (!types.has('Organization') || !types.has('WebSite') || !types.has('WebPage')) {
          fail(`Missing core @graph nodes in ${relFile}`);
        }
        if (routePath === '/' && (!types.has('SoftwareApplication') || !types.has('VideoObject'))) {
          fail(`Homepage missing SoftwareApplication/VideoObject in ${relFile}`);
        }
        if (routePath === '/sss/' && !types.has('FAQPage')) {
          fail(`FAQ page missing FAQPage schema in ${relFile}`);
        }
        if (routePath !== '/' && !is404 && !types.has('BreadcrumbList')) {
          fail(`Inner page missing BreadcrumbList schema in ${relFile}`);
        }
      }
    } catch (err) {
      fail(`Invalid JSON-LD JSON in ${relFile}: ${err.message}`);
    }
  }

  const attrRe = /\b(?:href|src|poster)="(\/[^"#?]*)"/g;
  let m;
  while ((m = attrRe.exec(html)) !== null) {
    const linked = SITE_URLS.get(m[1]);
    if (linked) {
      urlsToProbe.add(linked);
      continue;
    }
    // The promo video is untracked (repo policy: media bytes stay out of git),
    // so a clean clone does not have it. The live step reports the skip and
    // still probes the file when it is present.
    if (m[1].startsWith('/assets/video/')) continue;
    fail(`Link in ${relFile} points at a path the build did not produce: ${m[1]}`);
  }
}

step('[2-5/10] License, locale/RTL, SEO meta, JSON-LD, link security', () => {
  for (const code of LOCALE_ORDER) {
    for (const r of ROUTES) {
      const rel = code === 'en' ? r.relFile : `${code}/${r.relFile}`;
      auditHtmlFile(rel, code, r.routePath, false);
      urlsToProbe.add(localePath(code, r.routePath));
    }
  }
  auditHtmlFile('404.html', 'en', '/404.html', true);
  console.log(`  ${htmlChecked} pages, ${rtlCount} Arabic RTL, ${blankLinksChecked} external links checked`);
});

// ---------------------------------------------------------------- 6. sitemap ---
step('[6/10] sitemap, robots, security.txt, generated redirects, published claims', () => {
  const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const locMatches = sitemap.match(new RegExp(`<loc>${escapeRegExp(DOMAIN)}[^<]+</loc>`, 'g')) || [];
  if (locMatches.length !== LOCALE_ORDER.length * ROUTES.length) {
    fail(`Expected ${LOCALE_ORDER.length * ROUTES.length} sitemap <loc> entries, got ${locMatches.length}`);
  }
  // A lastmod that is always "today" is a signal crawlers learn to ignore, and
  // it makes the build non-deterministic. build-v2.cjs no longer writes one.
  if (/<lastmod>/.test(sitemap)) fail('sitemap.xml contains <lastmod>; builds are no longer date-stable');

  const tokensCss = fs.readFileSync(path.join(ROOT, 'assets/css/tokens.css'), 'utf8');
  const fontRe = /url\("\.\.\/fonts\/([^"]+)"\)/g;
  let fm;
  while ((fm = fontRe.exec(tokensCss)) !== null) {
    const fontUrl = '/assets/fonts/' + fm[1];
    const linkedFont = SITE_URLS.get(fontUrl);
    if (!linkedFont) fail(`tokens.css references a font the build does not contain: ${fontUrl}`);
    else urlsToProbe.add(linkedFont);
  }

  const redirectsPath = path.join(ROOT, 'deploy/nginx/redirects.conf');
  if (!fs.existsSync(redirectsPath)) {
    fail('deploy/nginx/redirects.conf is missing; run scripts/build-redirects.cjs');
  } else if (fs.readFileSync(redirectsPath, 'utf8').replace(/\r\n/g, '\n') !== nginxRedirects()) {
    // Normalise CRLF: a Windows checkout writes the file with CRLF while the
    // generator emits LF, and comparing the raw text would fail on every
    // developer machine for a file that is perfectly current.
    fail('deploy/nginx/redirects.conf is out of date; run scripts/build-redirects.cjs');
  }

  // A deep rule that also matches the section's own index.html loops: serving
  // /tr/urun/ re-enters location matching as /tr/urun/index.html, the rule
  // matches that, and redirects to /tr/urun/ again. The live site did exactly
  // that for every product and security page, because the preview server this
  // suite starts has no redirect rules at all -- a reminder that a gate can
  // only see what it serves.
  if (fs.existsSync(redirectsPath)) {
    const rules = fs
      .readFileSync(redirectsPath, 'utf8')
      .split(/\r?\n/)
      .filter((line) => line.startsWith('location ~ '));
    for (const rule of rules) {
      if (rule.includes('/(.+)$') && !rule.includes('(?!index\\.html$)')) {
        fail(`redirect rule would loop on its own index page: ${rule}`);
      }
    }
  }

  // The nginx configuration has to be in the repository, not merely on the
  // author's disk. The first deployment went live without CSP, HSTS or the v1
  // redirects because a bare `deploy/` rule in .gitignore matched this
  // directory at any depth, so none of these files were ever committed --
  // and every gate here reads the filesystem, which had them.
  let tracked = null;
  try {
    tracked = execFileSync('git', ['ls-files', '--', 'deploy'], { cwd: ROOT, encoding: 'utf8' })
      .split(/\r?\n/)
      .filter(Boolean);
  } catch {
    console.log('  not a git checkout — deploy tracking check skipped');
  }
  if (tracked) {
    for (const required of [
      'deploy/nginx/kalderashield.com.conf',
      'deploy/nginx/security-headers.conf',
      'deploy/nginx/redirects.conf',
      'deploy/README.md',
    ]) {
      if (!tracked.includes(required)) fail(`deploy file is not tracked by git: ${required}`);
    }
  }

  const llms = fs.readFileSync(path.join(ROOT, 'llms.txt'), 'utf8');
  if (!llms.includes(`v${config.release.desktop}`)) {
    fail(`llms.txt does not name desktop v${config.release.desktop}`);
  }
  if (!llms.includes(`v${config.release.extension}`)) {
    fail(`llms.txt does not name extension v${config.release.extension}`);
  }

  const home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const formattedTests = Number(config.claims.tests).toLocaleString('en-US');
  if (!home.includes(`data-count="${config.claims.tests}"`)) {
    fail(`Home metrics do not carry data-count="${config.claims.tests}"`);
  }
  if (!home.includes(formattedTests)) {
    fail(`Home metrics do not print ${formattedTests}`);
  }

  // robots.txt and security.txt point at the deployment's own domain and
  // mailbox. They are hand-written files next to generated ones, so they are
  // the ones that drift.
  const robots = fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8');
  if (!robots.includes(`Sitemap: ${DOMAIN}/sitemap.xml`)) {
    fail(`robots.txt does not point at ${DOMAIN}/sitemap.xml`);
  }

  const securityTxt = fs.readFileSync(path.join(ROOT, '.well-known/security.txt'), 'utf8');
  if (!securityTxt.includes(`Contact: mailto:${config.email.security}`)) {
    fail(`security.txt Contact is not ${config.email.security}`);
  }
  if (!securityTxt.includes(`Canonical: ${DOMAIN}/.well-known/security.txt`)) {
    fail(`security.txt Canonical is not ${DOMAIN}/.well-known/security.txt`);
  }
  const expires = (securityTxt.match(/^Expires:\s*(\S+)$/m) || [])[1];
  if (!expires || Number.isNaN(Date.parse(expires)) || Date.parse(expires) < Date.now()) {
    fail(`security.txt Expires is missing, unparsable or in the past: ${expires}`);
  }

  // Search Console verification: present in the markup when configured, and it
  // must be the configured token.
  const googleToken = config.verification && config.verification.google;
  if (googleToken) {
    if (!home.includes(`<meta name="google-site-verification" content="${googleToken}">`)) {
      fail('google-site-verification meta is missing from the homepage');
    }
  }

  // The social card must exist where the metadata says it does.
  const ogImage = (home.match(/<meta property="og:image" content="([^"]+)">/) || [])[1];
  if (!ogImage || !ogImage.startsWith(`${DOMAIN}/`)) {
    fail(`og:image is missing or not absolute: ${ogImage}`);
  } else {
    const ogPath = path.join(ROOT, ogImage.slice(DOMAIN.length).replace(/^\//, ''));
    if (!fs.existsSync(ogPath)) fail(`og:image file does not exist: ${ogPath}`);
  }
});

// ------------------------------------------------------------ 7. live HTTP ---
function httpHead(port, reqPath, headers) {
  // Every caller passes a path from SITE_URLS or a literal written here, and
  // the host and port come from this function, so the request cannot be aimed
  // anywhere but the preview server started below.
  const target = new URL(reqPath, 'http://127.0.0.1/');
  return new Promise((resolve, reject) => {
    const onResponse = (res) => {
      res.resume();
      resolve({ status: res.statusCode, headers: res.headers });
    };
    const req = http.request({ host: '127.0.0.1', port, path: target.pathname + target.search, method: 'HEAD', headers: headers || {} }, onResponse);
    req.on('error', reject);
    req.end();
  });
}

async function liveHttpStep() {
  const port = 4196;
  const child = spawn(process.execPath, [path.join(ROOT, 'preview.cjs')], {
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Preview server timeout')), 5000);
    child.stdout.on('data', (chunk) => {
      if (chunk.toString().includes('preview ready')) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error('Preview server exited with code ' + code));
    });
  });

  const before = failures;
  try {
    let okCount = 0;
    let skippedVideo = 0;
    const videoPath = path.join(ROOT, 'assets/video/kalderashield-promo.mp4');
    const videoPresent = fs.existsSync(videoPath);

    for (const u of urlsToProbe) {
      // The promo video is not tracked (repo policy: media bytes stay out of
      // git), so a fresh clone and CI do not have it. The markup still
      // references it, and the deploy carries it; probe when present, note the
      // skip when absent. Every other local URL must resolve.
      if (u.startsWith('/assets/video/') && !fs.existsSync(path.join(ROOT, u))) {
        skippedVideo += 1;
        continue;
      }
      const res = await httpHead(port, u);
      if (res.status !== 200) {
        fail(`HTTP ${res.status} on ${u}`);
      } else {
        okCount += 1;
        if (u === '/') {
          const h = res.headers;
          const csp = h['content-security-policy'] || '';
          for (const required of ["base-uri 'self'", "form-action 'none'", "object-src 'none'", "frame-ancestors 'none'", "connect-src 'none'"]) {
            if (!csp.includes(required)) fail(`CSP missing ${required}`);
          }
          if (h['cross-origin-opener-policy'] !== 'same-origin') fail('Missing COOP header');
          if (h['cross-origin-resource-policy'] !== 'same-origin') fail('Missing CORP header');
          if (h['x-frame-options'] !== 'DENY') fail('Missing X-Frame-Options');
          if (h['referrer-policy'] !== 'no-referrer') fail('Missing Referrer-Policy');
          if (!h['permissions-policy']) fail('Missing Permissions-Policy');
          if (h['x-content-type-options'] !== 'nosniff') fail('Missing X-Content-Type-Options');
        }
      }
    }

    if (videoPresent) {
      const rangeRes = await httpHead(port, '/assets/video/kalderashield-promo.mp4', { Range: 'bytes=0-1023' });
      if (rangeRes.status !== 206) fail(`Video Range expected 206, got ${rangeRes.status}`);
    } else {
      console.log('  promo video absent from this checkout (untracked by policy) — Range check skipped');
    }

    const nfRes = await httpHead(port, '/does-not-exist-v2-check');
    if (nfRes.status !== 404 || !(nfRes.headers['content-type'] || '').includes('text/html')) {
      fail(`404.html check failed: ${nfRes.status}`);
    }

    console.log(
      `  ${okCount}/${urlsToProbe.size - skippedVideo} URLs 200` +
        `${videoPresent ? ', video 206' : ''}${skippedVideo ? `, ${skippedVideo} untracked media skipped` : ''}, 404 styled`
    );
  } finally {
    child.kill();
  }

  if (failures === before) console.log('PASS [7/10] Live HTTP & hardened headers');
  else console.error(`FAIL [7/10] Live HTTP & hardened headers — ${failures - before} error(s)`);
}

// ----------------------------------------------------- 8. v1 URL continuity ---
function v2Serves(pathname) {
  const rel = pathname.replace(/^\/+/, '');
  if (rel === '') return fs.existsSync(path.join(ROOT, 'index.html'));
  const direct = path.join(ROOT, rel);
  if (fs.existsSync(direct) && fs.statSync(direct).isFile()) return true;
  return fs.existsSync(path.join(direct, 'index.html'));
}

step('[8/10] v1 URLs: served, or redirected to a page v2 has', () => {
  const sitemapPath = path.join(V1_ROOT, 'sitemap.xml');
  if (!fs.existsSync(sitemapPath)) {
    console.log('  v1 sitemap not present (v1 removed) — continuity check skipped');
    return;
  }
  const sitemap = fs.readFileSync(sitemapPath, 'utf8');
  const locs = sitemap.match(/<loc>[^<]+<\/loc>/g) || [];
  let served = 0;
  let redirected = 0;
  for (const loc of locs) {
    const pathname = new URL(loc.replace(/<\/?loc>/g, '')).pathname;
    if (v2Serves(pathname)) {
      served += 1;
      continue;
    }
    const target = mapPath(pathname);
    if (!target) {
      fail(`v1 URL has no v2 page and no redirect: ${pathname}`);
      continue;
    }
    const targetPath = target.split('#')[0];
    if (!v2Serves(targetPath)) {
      fail(`v1 URL redirects to a missing page: ${pathname} -> ${target}`);
      continue;
    }
    redirected += 1;
  }
  console.log(`  ${locs.length} v1 URLs: ${served} still served, ${redirected} redirected, 0 unmatched`);
});

// ------------------------------------------------------ 9. anchor targets ---
step('[9/10] In-page anchors resolve', () => {
  let checked = 0;
  for (const [relFile, hrefs] of pageAnchors) {
    for (const href of hrefs) {
      if (/^https?:/i.test(href)) continue;
      const hashIndex = href.indexOf('#');
      const withoutHash = href.slice(0, hashIndex);
      const fragment = href.slice(hashIndex + 1);
      if (!fragment) continue;
      checked += 1;

      let targetRel;
      if (!withoutHash) {
        targetRel = relFile;
      } else {
        const abs = withoutHash.startsWith('/')
          ? path.join(ROOT, withoutHash.slice(1))
          : path.join(ROOT, path.dirname(relFile), withoutHash);
        const exists = fs.existsSync(abs);
        const file = exists && fs.statSync(abs).isDirectory() ? path.join(abs, 'index.html') : abs;
        targetRel = path.relative(ROOT, file).replace(/\\/g, '/');
      }

      if (!pageIds.has(targetRel)) {
        fail(`${relFile}: ${href} points at a page that is not generated (${targetRel})`);
        continue;
      }
      if (!pageIds.get(targetRel).has(fragment)) {
        fail(`${relFile}: ${href} — no id="${fragment}" in ${targetRel}`);
      }
    }
  }
  console.log(`  ${checked} anchors checked across ${pageIds.size} pages`);
});

// ------------------------------------------------------- 10. v1 left alone ---
step('[10/10] Production kalderashield-website/ untouched', () => {
  if (!fs.existsSync(V1_ROOT)) {
    console.log('  v1 directory not present — nothing to protect');
    return;
  }
  const diffOut = execFileSync('git', ['status', '--porcelain', 'kalderashield-website'], {
    encoding: 'utf8',
    cwd: path.resolve(ROOT, '..'),
  }).trim();
  if (diffOut.length > 0) fail(`kalderashield-website/ modified unexpectedly:\n${diffOut}`);
});

(async () => {
  await liveHttpStep();

  if (failures > 0) {
    console.error(`\nFAILED with ${failures} error(s).`);
    process.exit(1);
  }
  console.log('\nALL V2 SECURITY, SEO & 12-LOCALE GATES PASSED');
})().catch((err) => {
  console.error('check-v2 crashed:', err);
  process.exit(1);
});
