#!/usr/bin/env node
'use strict';

/**
 * KalderaShield v2 — Phase 3 12-Language Static Site Generator
 * Generates 12 locales x 9 pages = 108 pages + 404.html + hreflang sitemap.xml
 * Global default: en (root '/'), plus tr, de, fr, es, it, pt, ru, ja, ko, zh, ar (RTL)
 */

const fs = require('node:fs');
const path = require('node:path');
const { LOCALE_ORDER, localePath } = require('../i18n/locales.cjs');
const { siteOrigin, ROOT } = require('./site-config.cjs');
const { renderPage } = require('../templates/layout.cjs');
const { renderHome } = require('../templates/render-home.cjs');
const {
  renderUrun,
  renderEklenti,
  renderGuvenlik,
  renderDownload,
  renderSss,
  renderLegal,
  render404,
} = require('../templates/render-pages.cjs');

const DOMAIN = siteOrigin();

const ROUTES = [
  { routePath: '/', relFile: 'index.html', priority: '1.0', build: (l) => renderHome(l) },
  { routePath: '/urun/', relFile: 'urun/index.html', priority: '0.9', build: (l) => renderUrun(l) },
  { routePath: '/guvenlik/', relFile: 'guvenlik/index.html', priority: '0.9', build: (l) => renderGuvenlik(l) },
  { routePath: '/eklenti/', relFile: 'eklenti/index.html', priority: '0.9', build: (l) => renderEklenti(l) },
  { routePath: '/download/', relFile: 'download/index.html', priority: '0.9', build: (l) => renderDownload(l) },
  { routePath: '/sss/', relFile: 'sss/index.html', priority: '0.8', build: (l) => renderSss(l) },
  { routePath: '/privacy.html', relFile: 'privacy.html', priority: '0.5', build: (l) => renderLegal(l, 'privacy') },
  { routePath: '/terms.html', relFile: 'terms.html', priority: '0.5', build: (l) => renderLegal(l, 'terms') },
  { routePath: '/code-signing-policy.html', relFile: 'code-signing-policy.html', priority: '0.6', build: (l) => renderLegal(l, 'signing') },
];

function writeFile(relPath, content) {
  const fullPath = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf8');
}

// Clean obsolete /en directory now that English is the global root '/'
fs.rmSync(path.join(ROOT, 'en'), { recursive: true, force: true });

let pageCount = 0;
const sitemapEntries = [];

for (const code of LOCALE_ORDER) {
  for (const r of ROUTES) {
    const outRel = code === 'en' ? r.relFile : `${code}/${r.relFile}`;
    const pageSpec = r.build(code);
    writeFile(outRel, renderPage(pageSpec));
    pageCount += 1;

    const url = `${DOMAIN}${localePath(code, r.routePath)}`;
    const alternates = LOCALE_ORDER.map(
      (altCode) =>
        `    <xhtml:link rel="alternate" hreflang="${altCode}" href="${DOMAIN}${localePath(altCode, r.routePath)}" />`
    ).join('\n');
    const xDefault = `    <xhtml:link rel="alternate" hreflang="x-default" href="${DOMAIN}${localePath('en', r.routePath)}" />`;

    // No <lastmod>. The only date this generator could write is "the minute the
    // build ran", which stamps 108 URLs as changed on every rebuild and teaches
    // crawlers to ignore the field. Omitting it is honest and keeps the build
    // deterministic, which is what lets CI diff the committed tree against a
    // fresh build.
    sitemapEntries.push(
      `  <url>\n    <loc>${url}</loc>\n    <priority>${r.priority}</priority>\n${alternates}\n${xDefault}\n  </url>`
    );
  }
}

// 404.html
writeFile('404.html', renderPage(render404()));
pageCount += 1;

// sitemap.xml
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemapEntries.join('\n')}
</urlset>
`;
writeFile('sitemap.xml', sitemapXml);

console.log(`Built ${pageCount} HTML pages (${LOCALE_ORDER.length} locales x ${ROUTES.length} routes + 404.html) and sitemap.xml (${sitemapEntries.length} URLs).`);
