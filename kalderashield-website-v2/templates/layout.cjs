'use strict';

/**
 * KalderaShield v2 — 12-Language Strict-CSP + Full SEO HTML Layout Template
 * Global default locale: English ('en') at root '/'.
 * Includes Organization, WebSite, BreadcrumbList JSON-LD @graph, OG/Twitter locales,
 * robots/keywords meta, Arabic RTL, and 12-language dropdown switcher.
 */

const { LOCALES, LOCALE_ORDER, localePath } = require('../i18n/locales.cjs');
const { config, siteOrigin, applyClaims } = require('../scripts/site-config.cjs');

const DOMAIN = siteOrigin();

function escapeAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildJsonLdGraph({ loc, routePath, canonicalUrl, title, description, breadcrumbName, extraJsonLd }) {
  const graph = [
    {
      '@type': 'Organization',
      '@id': `${DOMAIN}/#organization`,
      name: 'KalderaShield',
      url: `${DOMAIN}/`,
      logo: {
        '@type': 'ImageObject',
        url: `${DOMAIN}/assets/images/icon-512.png`,
        width: 512,
        height: 512,
      },
      sameAs: [
        'https://github.com/hafgit99/kalderashield',
        'https://addons.mozilla.org/firefox/addon/kalderashield-extension/',
        'https://chromewebstore.google.com/detail/kalderashield/oaeaklikcpdikgdeopmfibjljpdhjbfk',
        'https://www.bestpractices.dev/en/projects/14390',
      ],
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'security',
        email: 'admin@kalderashield.com',
      },
    },
    {
      '@type': 'WebSite',
      '@id': `${DOMAIN}/#website`,
      url: `${DOMAIN}/`,
      name: 'KalderaShield',
      inLanguage: loc.code,
      publisher: { '@id': `${DOMAIN}/#organization` },
    },
    {
      '@type': 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: title,
      description,
      inLanguage: loc.code,
      isPartOf: { '@id': `${DOMAIN}/#website` },
      about: { '@id': `${DOMAIN}/#organization` },
    },
  ];

  if (routePath !== '/' && routePath !== '/404.html') {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: loc.homeLabel,
          item: `${DOMAIN}${localePath(loc.code, '/')}`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: breadcrumbName || title.split('—')[0].trim(),
          item: canonicalUrl,
        },
      ],
    });
  }

  if (Array.isArray(extraJsonLd)) {
    for (const node of extraJsonLd) {
      const clone = { ...node };
      delete clone['@context'];
      graph.push(clone);
    }
  } else if (extraJsonLd && typeof extraJsonLd === 'object') {
    const clone = { ...extraJsonLd };
    delete clone['@context'];
    graph.push(clone);
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

function renderPage({
  lang,
  routePath,
  activeNav,
  title,
  description,
  breadcrumbName = '',
  bodyHtml,
  includeCryptoLab = false,
  jsonLd = null,
}) {
  const loc = LOCALES[lang] || LOCALES.en;
  const is404 = routePath === '/404.html';
  const homeHref = localePath(loc.code, '/');
  const canonicalPath = is404 ? '/404.html' : localePath(loc.code, routePath);
  const canonicalUrl = `${DOMAIN}${canonicalPath}`;

  const robotsContent = is404
    ? 'noindex, follow'
    : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

  const hreflangs = is404
    ? ''
    : LOCALE_ORDER.map(
        (code) =>
          `  <link rel="alternate" hreflang="${code}" href="${DOMAIN}${localePath(code, routePath)}">`
      ).join('\n') +
      `\n  <link rel="alternate" hreflang="x-default" href="${DOMAIN}${localePath('en', routePath)}">`;

  const ogAltLocales = LOCALE_ORDER.filter((c) => c !== loc.code)
    .map((c) => `  <meta property="og:locale:alternate" content="${LOCALES[c].ogLocale}">`)
    .join('\n');

  const navOrder = [
    { id: 'urun', rel: '/urun/' },
    { id: 'guvenlik', rel: '/guvenlik/' },
    { id: 'eklenti', rel: '/eklenti/' },
    { id: 'download', rel: '/download/' },
    { id: 'sss', rel: '/sss/' },
  ];

  const navLinksHtml = navOrder
    .map((item) => {
      const current = item.id === activeNav ? ' aria-current="page"' : '';
      return `        <a class="nav-link" href="${localePath(loc.code, item.rel)}"${current}>${loc.nav[item.id]}</a>`;
    })
    .join('\n');

  const langOptionsHtml = LOCALE_ORDER.map((code) => {
    const target = LOCALES[code];
    const targetHref = is404 ? localePath(code, '/') : localePath(code, routePath);
    const isCurrent = code === loc.code ? ' aria-current="true"' : '';
    return `            <a class="lang-option" href="${targetHref}" hreflang="${code}" lang="${code}"${isCurrent}><span>${target.nativeName}</span><span class="lang-code">${code}</span></a>`;
  }).join('\n');

  const ldObj = buildJsonLdGraph({
    loc,
    routePath,
    canonicalUrl,
    title,
    description,
    breadcrumbName,
    extraJsonLd: jsonLd,
  });

  const cryptoLabScript = includeCryptoLab
    ? '\n  <script src="/assets/js/crypto-lab.js" defer></script>'
    : '';

  /* Search Console verification. The domain is already verified by the TXT
   * record (`google-site-verification=...` on kalderashield.com), which is why
   * no token was ever in the v1 markup; the meta tag is the second method and
   * survives a DNS change. Empty config emits nothing. */
  const VERIFICATION_NAMES = { google: 'google-site-verification', bing: 'msvalidate.01' };
  const verificationTags = Object.entries(config.verification || {})
    .filter(([, value]) => typeof value === 'string' && value.trim() !== '')
    .map(([key, value]) => `  <meta name="${VERIFICATION_NAMES[key] || key}" content="${escapeAttr(value)}">`)
    .join('\n');

  return applyClaims(`<!DOCTYPE html>
<html lang="${loc.code}" dir="${loc.dir}" data-theme="dark" data-site-version="${config.release.desktop}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeAttr(title)}</title>
  <meta name="description" content="${escapeAttr(description)}">
  <meta name="keywords" content="${escapeAttr(loc.keywords)}">
  <meta name="author" content="KalderaShield">
${verificationTags ? `${verificationTags}\n` : ''}  <meta name="robots" content="${robotsContent}">
  <meta name="theme-color" content="#07090f">
  <link rel="canonical" href="${canonicalUrl}">
${hreflangs}
  <link rel="manifest" href="/site.webmanifest">
  <link rel="icon" type="image/png" href="/favicon.png">
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="apple-touch-icon" href="/assets/images/apple-touch-icon.png">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="KalderaShield">
  <meta property="og:url" content="${canonicalUrl}">
  <meta property="og:locale" content="${loc.ogLocale}">
${ogAltLocales}
  <meta property="og:title" content="${escapeAttr(title)}">
  <meta property="og:description" content="${escapeAttr(description)}">
  <meta property="og:image" content="${DOMAIN}/assets/images/og-card.jpg">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:width" content="1280">
  <meta property="og:image:height" content="640">
  <meta property="og:image:alt" content="${escapeAttr(title)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeAttr(title)}">
  <meta name="twitter:description" content="${escapeAttr(description)}">
  <meta name="twitter:image" content="${DOMAIN}/assets/images/og-card.jpg">
  <meta name="twitter:image:alt" content="${escapeAttr(title)}">
  <link rel="stylesheet" href="/assets/css/tokens.css">
  <link rel="stylesheet" href="/assets/css/base.css">
  <link rel="stylesheet" href="/assets/css/components.css">
  <link rel="stylesheet" href="/assets/css/animations.css">
  <script type="application/ld+json">
${JSON.stringify(ldObj, null, 2).replace(/</g, '\\u003c')}
  </script>
</head>
<body>
  <a class="skip-link" href="#main-content">${loc.skip}</a>

  <header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="${homeHref}" aria-label="KalderaShield ${escapeAttr(loc.homeLabel)}">
        <img src="/assets/images/icon-128.png" alt="KalderaShield" width="34" height="34">
        <span>Kaldera<span class="brand-accent">Shield</span></span>
      </a>

      <nav class="site-nav" id="site-nav" aria-label="${escapeAttr(loc.navAria)}">
${navLinksHtml}
      </nav>

      <div class="header-controls">
        <button
          type="button"
          class="pill-switch"
          data-theme-toggle
          data-label-dark="${escapeAttr(loc.themeDark)}"
          data-label-light="${escapeAttr(loc.themeLight)}"
          data-label-system="${escapeAttr(loc.themeSystem)}"
          aria-label="${escapeAttr(loc.themeAria)}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
          </svg>
          <span data-theme-label>${loc.themeDark}</span>
        </button>

        <details class="lang-menu">
          <summary class="pill-switch" aria-label="${escapeAttr(loc.langAria)}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/>
              <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
            </svg>
            <span>${loc.code.toUpperCase()}</span>
          </summary>
          <div class="lang-dropdown" role="menu" aria-label="${escapeAttr(loc.langAria)}">
${langOptionsHtml}
          </div>
        </details>

        <a class="btn btn-primary btn-sm" href="${localePath(loc.code, '/download/')}">${loc.ctaBtn}</a>

        <button
          type="button"
          class="nav-toggle"
          data-nav-toggle
          aria-controls="site-nav"
          aria-expanded="false"
          aria-label="${escapeAttr(loc.menuAria)}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16"/>
          </svg>
        </button>
      </div>
    </div>
  </header>

  <main id="main-content">
${bodyHtml}
  </main>

  <footer class="site-footer">
    <div class="wrap">
      <div class="footer-grid">
        <div>
          <a class="brand" href="${homeHref}">
            <img src="/assets/images/icon-128.png" alt="KalderaShield" width="32" height="32">
            <span>Kaldera<span class="brand-accent">Shield</span></span>
          </a>
          <p class="footer-brand-desc">${loc.footerDesc}</p>
        </div>

        <div class="footer-col">
          <h3>${loc.footerCols.product}</h3>
          <ul>
            <li><a href="${localePath(loc.code, '/urun/')}">${loc.footerLinks.urun}</a></li>
            <li><a href="${localePath(loc.code, '/guvenlik/')}">${loc.footerLinks.guvenlik}</a></li>
            <li><a href="${localePath(loc.code, '/eklenti/')}">${loc.footerLinks.eklenti}</a></li>
            <li><a href="${localePath(loc.code, '/sss/')}">${loc.footerLinks.sss}</a></li>
          </ul>
        </div>

        <div class="footer-col">
          <h3>${loc.footerCols.downloads}</h3>
          <ul>
            <li><a href="${localePath(loc.code, '/download/')}">${loc.footerLinks.download}</a></li>
            <li><a href="https://apps.microsoft.com/detail/9P5HS0KS6JXH" target="_blank" rel="noopener noreferrer">Microsoft Store (Windows)</a></li>
            <li><a href="https://chromewebstore.google.com/detail/kalderashield/oaeaklikcpdikgdeopmfibjljpdhjbfk" target="_blank" rel="noopener noreferrer">${loc.footerLinks.chrome}</a></li>
            <li><a href="https://addons.mozilla.org/firefox/addon/kalderashield-extension/" target="_blank" rel="noopener noreferrer">${loc.footerLinks.amo}</a></li>
            <li><a href="${localePath(loc.code, '/download/')}#dl-linux">${loc.footerLinks.linuxWin}</a></li>
            <li><a href="${localePath(loc.code, '/download/')}#dl-macos">macOS (.dmg)</a></li>
            <li><a href="${localePath(loc.code, '/download/')}#dl-android">${loc.footerLinks.android}</a></li>
          </ul>
        </div>

        <div class="footer-col">
          <h3>${loc.footerCols.security}</h3>
          <ul>
            <li><a href="https://github.com/hafgit99/kalderashield" target="_blank" rel="noopener noreferrer">${loc.footerLinks.source}</a></li>
            <li><a href="${localePath(loc.code, '/privacy.html')}">${loc.footerLinks.privacy}</a></li>
            <li><a href="${localePath(loc.code, '/terms.html')}">${loc.footerLinks.terms}</a></li>
            <li><a href="${localePath(loc.code, '/code-signing-policy.html')}">${loc.footerLinks.signing}</a></li>
          </ul>
        </div>
      </div>

      <div class="footer-bottom">
        <span>${loc.footerCopy}</span>
        <span class="mono">${config.brand} v${config.release.desktop} · Apache-2.0 · 12 Locales · Strict CSP</span>
      </div>
    </div>
  </footer>

  <script src="/assets/js/app.js" defer></script>${cryptoLabScript}
</body>
</html>
`);
}

module.exports = { renderPage };
