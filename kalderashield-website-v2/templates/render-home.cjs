'use strict';

/**
 * KalderaShield v2 — 12-Language Flagship Homepage Renderer
 * Renders all 10 interactive sections using the selected locale dictionary.
 */

const { LOCALES, LOCALE_ORDER, localePath } = require('../i18n/locales.cjs');
const { config, formatCount } = require('../scripts/site-config.cjs');
const { renderAttachmentsSection } = require('./render-attachments-3d.cjs');

const SUBTITLE_LABELS = {
  tr: 'Türkçe', en: 'English', de: 'Deutsch', fr: 'Français',
  es: 'Español', it: 'Italiano', pt: 'Português', ru: 'Русский',
  ja: '日本語', ko: '한국어', zh: '中文', ar: 'العربية',
};

function renderHome(lang) {
  const loc = LOCALES[lang] || LOCALES.en;
  const h = loc.home;
  const u = h.labUnits;
  const b = h.bentoCards;
  const dlHref = localePath(loc.code, '/download/');
  const extHref = localePath(loc.code, '/eklenti/');
  const secHref = localePath(loc.code, '/guvenlik/');
  const signHref = localePath(loc.code, '/code-signing-policy.html');

  const tabIcons = [
    '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 9h20"/>',
    '<circle cx="7.5" cy="15.5" r="5.5"/><path d="M21 2l-9.6 9.6M15.5 7.5l3 3"/>',
    '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/>',
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  ];

  const tabIds = ['vault', 'extension', 'passkey', 'security', 'generator', 'backup'];
  const tabImgs = [
    '/assets/images/app-vault.webp',
    '/assets/images/ext-popup-1280x800.png',
    '/assets/images/app-passkey.webp',
    '/assets/images/app-security.webp',
    '/assets/images/app-generator.webp',
    '/assets/images/app-backup.webp',
  ];

  const tabsHtml = h.tabs
    .map(
      (label, i) => `          <button type="button" class="showcase-tab" role="tab" id="tab-${tabIds[i]}" aria-selected="${i === 0 ? 'true' : 'false'}" aria-controls="panel-${tabIds[i]}" tabindex="${i === 0 ? '0' : '-1'}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${tabIcons[i]}</svg>
            <span>${label}</span>
          </button>`
    )
    .join('\n');

  const panelsHtml = h.tabPanels
    .map((panel, i) => {
      const hiddenAttr = i === 0 ? '' : ' hidden';
      const ptsHtml = panel.pts
        .map(
          (pt) => `              <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>
                <span>${pt}</span>
              </li>`
        )
        .join('\n');

      const mediaHtml =
        i === 1
          ? `          <div class="showcase-dual">
            <div class="showcase-media">
              <img src="/assets/images/ext-popup-1280x800.png" alt="KalderaShield ${h.tabs[1]} Popup" width="1280" height="800" loading="lazy">
            </div>
            <div class="showcase-thumbs">
              <div class="showcase-thumb-card">
                <img src="/assets/images/ext-popup-1280x800.png" alt="KalderaShield Popup Autofill" width="1280" height="800" loading="lazy">
                <div class="showcase-thumb-cap">Popup · Autofill</div>
              </div>
              <div class="showcase-thumb-card">
                <img src="/assets/images/ext-generator-1280x800.png" alt="KalderaShield Extension Generator" width="1280" height="800" loading="lazy">
                <div class="showcase-thumb-cap">Generator · CSPRNG</div>
              </div>
            </div>
          </div>`
          : `          <div class="showcase-media">
            <img src="${tabImgs[i]}" alt="KalderaShield ${h.tabs[i]}" width="1280" height="800" loading="lazy">
          </div>`;

      const extraBtns =
        i === 1
          ? `\n            <div class="btn-row">
              <a class="btn btn-primary btn-sm" href="https://chromewebstore.google.com/detail/kalderashield/oaeaklikcpdikgdeopmfibjljpdhjbfk" target="_blank" rel="noopener noreferrer">${h.ctaChrome}</a>
              <a class="btn btn-secondary btn-sm" href="https://addons.mozilla.org/firefox/addon/kalderashield-extension/" target="_blank" rel="noopener noreferrer">${h.ctaAmo}</a>
              <a class="btn btn-ghost btn-sm" href="${extHref}">${loc.nav.eklenti}</a>
            </div>`
          : '';

      return `        <div class="showcase-stage${i === 0 ? ' reveal' : ''}" role="tabpanel" id="panel-${tabIds[i]}" aria-labelledby="tab-${tabIds[i]}"${hiddenAttr}>
${mediaHtml}
          <div class="showcase-info">
            <span class="bento-tag${i === 3 ? ' bento-tag-pq' : ''}">${panel.tag}</span>
            <h3>${panel.h3}</h3>
            <p class="muted">${panel.p}</p>
            <ul class="showcase-points">
${ptsHtml}
            </ul>${extraBtns}
          </div>
        </div>`;
    })
    .join('\n\n');

  const compRowsHtml = h.compRows
    .map((row, idx) => {
      const ksClass = idx === 9 ? 'cell-partial' : 'cell-yes';
      return `                  <tr>
                    <th scope="row">${row[0]}</th>
                    <td class="col-ks"><span class="cell-badge ${ksClass}">${row[1]}</span></td>
                    <td><span class="cell-badge cell-no">${row[2]}</span></td>
                    <td><span class="cell-badge cell-partial">${row[3]}</span></td>
                  </tr>`;
    })
    .join('\n');

  const tracksHtml = LOCALE_ORDER.map(
    (code) =>
      `            <track kind="subtitles" src="/assets/video/subs/${code}.vtt" srclang="${code}" label="${SUBTITLE_LABELS[code]}"${code === loc.code ? ' default' : ''}>`
  ).join('\n');

  const jsonLd = [
    {
      '@type': 'SoftwareApplication',
      '@id': 'https://kalderashield.com/#software',
      name: 'KalderaShield',
      applicationCategory: 'SecurityApplication',
      applicationSubCategory: 'Password Manager',
      operatingSystem: 'Windows 10, Windows 11, Linux, macOS 10.13+, Android',
      softwareVersion: config.release.desktop,
      url: `https://kalderashield.com${localePath(loc.code, '/')}`,
      downloadUrl: 'https://apps.microsoft.com/detail/9P5HS0KS6JXH',
      installUrl: 'https://apps.microsoft.com/detail/9P5HS0KS6JXH',
      license: 'https://www.apache.org/licenses/LICENSE-2.0',
      isAccessibleForFree: true,
      inLanguage: loc.code,
      featureList: [
        'Local-first offline SQLite OPFS encrypted vault',
        'Argon2id (RFC 9106) 64 MiB native key derivation',
        'AES-256-GCM AEAD with per-entry HKDF-SHA256 subkeys',
        'NIST FIPS 203 ML-KEM-768 hybrid TLS 1.3 transport defense',
        'NIST FIPS 204 ML-DSA-65 post-quantum release signature verification',
        'Official Chrome Web Store (Chrome, Brave, Edge) & Mozilla Add-ons (AMO) browser extensions with PSL eTLD+1 anti-phishing',
        'WebAuthn / FIDO2 Passkeys and RFC 6238 TOTP authenticator',
        'Up to 250 MB per-item local encrypted file attachments (PDF, images, TXT, keys, ZIP) with HKDF-SHA256, AES-256-GCM, and AAD v1',
        '24-word BIP-39 Emergency Recovery Kit and offline LAN/QR sync',
      ],
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    },
    {
      '@type': 'VideoObject',
      name: h.videoH2,
      description: h.videoLead,
      thumbnailUrl: 'https://kalderashield.com/assets/images/video-poster.webp',
      contentUrl: 'https://kalderashield.com/assets/video/kalderashield-promo.mp4',
      uploadDate: '2026-04-01T00:00:00Z',
      inLanguage: loc.code,
    },
  ];

  const bodyHtml = `    <section class="hero" id="top">
      <div class="hero-backdrop" aria-hidden="true"></div>
      <div class="wrap">
        <div class="hero-grid">
          <div class="hero-copy">
            <div class="eyebrow eyebrow-pq">
              <span class="live-dot" aria-hidden="true"></span>
              <span>${h.eyebrow}</span>
            </div>

            <h1>
              ${h.h1a}<br>
              <span class="gradient-text">${h.h1b}</span>
            </h1>

            <p class="lead">${h.lead}</p>

            <div class="btn-row">
              <a
                id="hero-primary-cta"
                class="btn btn-primary btn-lg"
                href="${dlHref}"
                data-os-windows="${h.ctaOs.win}"
                data-href-windows="${dlHref}#dl-windows"
                data-os-linux="${h.ctaOs.linux}"
                data-href-linux="${dlHref}#dl-linux"
                data-os-android="${h.ctaOs.android}"
                data-href-android="${dlHref}#dl-android"
                data-os-macos="${h.ctaOs.mac}"
                data-href-macos="${dlHref}#dl-macos">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="7 10 12 15 17 10"/>
                  <line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
                <span data-cta-text>${h.ctaPrimary}</span>
              </a>

              <a class="btn btn-ghost btn-lg" href="${secHref}"><span>${h.ctaCrypto}</span></a>
            </div>

            <div class="hero-stores" aria-label="${h.heroStoresLabel}">
              <span class="hero-stores-label">${h.heroStoresLabel}</span>
              <div class="hero-store-grid">
                <a class="store-chip store-chip-ms" href="https://apps.microsoft.com/detail/9P5HS0KS6JXH" target="_blank" rel="noopener noreferrer">
                  <span class="store-chip-icon store-chip-icon-ms" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="currentColor">
                      <rect x="3" y="3" width="8.5" height="8.5" rx="1"/>
                      <rect x="12.5" y="3" width="8.5" height="8.5" rx="1"/>
                      <rect x="3" y="12.5" width="8.5" height="8.5" rx="1"/>
                      <rect x="12.5" y="12.5" width="8.5" height="8.5" rx="1"/>
                    </svg>
                  </span>
                  <span class="store-chip-text">
                    <span class="store-chip-title">Windows 10 / 11 · ${h.ctaMsStore}</span>
                    <span class="store-chip-sub">${h.ctaMsStoreSub}</span>
                  </span>
                  <svg class="store-chip-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>
                </a>

                <a class="store-chip" href="https://chromewebstore.google.com/detail/kalderashield/oaeaklikcpdikgdeopmfibjljpdhjbfk" target="_blank" rel="noopener noreferrer">
                  <span class="store-chip-icon store-chip-icon-chrome" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <circle cx="12" cy="12" r="9"/>
                      <circle cx="12" cy="12" r="3.5"/>
                      <line x1="12" y1="8.5" x2="20.2" y2="8.5"/>
                      <line x1="8.97" y1="13.75" x2="4.87" y2="6.65"/>
                      <line x1="15.03" y1="13.75" x2="10.93" y2="20.85"/>
                    </svg>
                  </span>
                  <span class="store-chip-text">
                    <span class="store-chip-title">Chrome · Brave · Edge</span>
                    <span class="store-chip-sub">${h.ctaChromeSub}</span>
                  </span>
                  <svg class="store-chip-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>
                </a>

                <a class="store-chip" href="https://addons.mozilla.org/firefox/addon/kalderashield-extension/" target="_blank" rel="noopener noreferrer">
                  <span class="store-chip-icon store-chip-icon-firefox" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <circle cx="12" cy="12" r="9"/>
                      <path d="M16.2 7.8a6 6 0 1 0 1.4 6.2"/>
                      <path d="M14.5 5.2c1.6 1.5 1.7 3.9-.2 5.1-1.1.7-2.4.5-3.2-.2"/>
                    </svg>
                  </span>
                  <span class="store-chip-text">
                    <span class="store-chip-title">Firefox</span>
                    <span class="store-chip-sub">${h.ctaAmoSub}</span>
                  </span>
                  <svg class="store-chip-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>
                </a>
              </div>
            </div>

            <ul class="hero-meta-strip">
              <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg><span>${h.meta[0]}</span></li>
              <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg><span>${h.meta[1]}</span></li>
              <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg><span>${h.meta[2]}</span></li>
            </ul>
          </div>

          <div class="hero-visual">
            <div class="floating-chip floating-chip-top float-slow" aria-hidden="true">
              <div class="chip-icon chip-icon-pq">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L3 7v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-9-5z"/><path d="M9 12l2 2 4-4"/></svg>
              </div>
              <div>
                <span class="chip-label">ML-KEM-768 + ML-DSA-65</span>
                <span class="chip-sub">${h.chipPq}</span>
              </div>
            </div>

            <div class="device-frame">
              <div class="device-topbar">
                <div class="device-dots" aria-hidden="true">
                  <span class="device-dot device-dot-r"></span>
                  <span class="device-dot device-dot-y"></span>
                  <span class="device-dot device-dot-g"></span>
                </div>
                <div class="device-title">
                  <span class="live-dot" aria-hidden="true"></span>
                  <span>kalderashield://local-vault.db · AES-256-GCM</span>
                </div>
                <span class="mono faint">v${config.release.desktop}</span>
              </div>
              <div class="device-screen">
                <img src="/assets/images/app-vault.webp" alt="KalderaShield Vault UI" width="1280" height="800" fetchpriority="high">
              </div>
            </div>

            <div class="floating-chip floating-chip-bottom float-delayed" aria-hidden="true">
              <div class="chip-icon chip-icon-accent">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
              </div>
              <div>
                <span class="chip-label">${h.chipAirgapTitle}</span>
                <span class="chip-sub">${h.chipAirgapSub}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="trust-ribbon reveal">
          <div class="metric-card"><span class="metric-val metric-val-accent" data-count="${config.claims.tests}">${formatCount(config.claims.tests)}</span><span class="metric-label">${h.metrics[0]}</span></div>
          <div class="metric-card"><span class="metric-val" data-count="${config.claims.lineCoverage}" data-prefix="≥" data-suffix="%">≥${config.claims.lineCoverage}%</span><span class="metric-label">${h.metrics[1]}</span></div>
          <div class="metric-card"><span class="metric-val metric-val-pq" data-count="12">12</span><span class="metric-label">${h.metrics[2]}</span></div>
          <div class="metric-card"><span class="metric-val metric-val-accent" data-count="0">0</span><span class="metric-label">${h.metrics[3]}</span></div>
        </div>

        <div class="trust-badges reveal">
          <a class="trust-pill" href="https://www.bestpractices.dev/en/projects/14390" target="_blank" rel="noopener noreferrer"><span>OpenSSF Best Practices #14390</span></a>
          <a class="trust-pill" href="https://scorecard.dev/viewer/?uri=github.com/hafgit99/kalderashield" target="_blank" rel="noopener noreferrer"><span>OpenSSF Scorecard</span></a>
          <a class="trust-pill" href="https://github.com/hafgit99/kalderashield/actions/workflows/codeql.yml" target="_blank" rel="noopener noreferrer"><span>CodeQL SAST</span></a>
          <span class="trust-pill"><span>NIST FIPS 203 &amp; FIPS 204</span></span>
          <a class="trust-pill trust-pill-warn" href="#transparency"><span>${h.auditPill}</span></a>
        </div>
      </div>
    </section>

    <section class="section-band" id="showcase">
      <div class="wrap">
        <div class="section-head reveal">
          <span class="eyebrow">${h.showcaseEyebrow}</span>
          <h2>${h.showcaseH2}</h2>
          <p class="lead">${h.showcaseLead}</p>
        </div>

        <div class="showcase-tabs reveal" role="tablist">
${tabsHtml}
        </div>

${panelsHtml}
      </div>
    </section>

    <section id="features">
      <div class="wrap">
        <div class="section-head reveal">
          <span class="eyebrow">${h.bentoEyebrow}</span>
          <h2>${h.bentoH2}</h2>
        </div>

        <div class="bento-grid">
          <article class="bento-card bento-span-7 reveal">
            <div>
              <span class="bento-tag">${b.pslTag}</span>
              <h3>${b.pslH3}</h3>
              <p>${b.pslP}</p>
            </div>
            <div class="bento-visual">
              <div class="domain-guard-demo">
                <div class="domain-row domain-row-ok"><span>https://accounts.github.com/login</span><span class="status-badge status-ok">${b.pslOk}</span></div>
                <div class="domain-row domain-row-block"><span>https://github.com.verify-account.net</span><span class="status-badge status-block">${b.pslBlock1}</span></div>
                <div class="domain-row domain-row-block"><span>http://paypa1-security.example/signin</span><span class="status-badge status-block">${b.pslBlock2}</span></div>
              </div>
            </div>
          </article>

          <article class="bento-card bento-span-5 reveal">
            <div>
              <span class="bento-tag">${b.extTag}</span>
              <h3>${b.extH3}</h3>
              <p>${b.extP}</p>
            </div>
            <div class="ext-gallery-pair">
              <div class="bento-media-wrap">
                <img src="/assets/images/ext-popup-1280x800.png" alt="KalderaShield Extension Popup" width="1280" height="800" loading="lazy">
              </div>
              <div class="bento-media-wrap">
                <img src="/assets/images/ext-generator-1280x800.png" alt="KalderaShield Extension Generator" width="1280" height="800" loading="lazy">
              </div>
            </div>
            <div class="btn-row">
              <a class="btn btn-primary btn-sm" href="https://chromewebstore.google.com/detail/kalderashield/oaeaklikcpdikgdeopmfibjljpdhjbfk" target="_blank" rel="noopener noreferrer">${h.ctaChrome}</a>
              <a class="btn btn-secondary btn-sm" href="https://addons.mozilla.org/firefox/addon/kalderashield-extension/" target="_blank" rel="noopener noreferrer">${h.ctaAmo}</a>
            </div>
          </article>

          <article class="bento-card bento-span-4 reveal">
            <div>
              <span class="bento-tag">${b.airTag}</span>
              <h3>${b.airH3}</h3>
              <p>${b.airP}</p>
            </div>
            <div class="bento-visual">
              <div class="airgap-meter">
                <div><span class="airgap-num">0 B/s</span><div class="faint mono mt-sm">${b.airSub}</div></div>
                <div class="airgap-bars" aria-hidden="true"><span class="airgap-bar"></span><span class="airgap-bar"></span><span class="airgap-bar"></span><span class="airgap-bar"></span><span class="airgap-bar"></span><span class="airgap-bar"></span></div>
              </div>
            </div>
          </article>

          <article class="bento-card bento-span-4 reveal">
            <div>
              <span class="bento-tag">${b.bipTag}</span>
              <h3>${b.bipH3}</h3>
              <p>${b.bipP}</p>
            </div>
            <div class="bento-visual">
              <div class="bip39-grid">
                <div class="bip39-word"><span>01</span>kaldera</div>
                <div class="bip39-word"><span>02</span>granite</div>
                <div class="bip39-word"><span>03</span>lattice</div>
                <div class="bip39-word"><span>04</span>quartz</div>
                <div class="bip39-word"><span>05</span>bastion</div>
                <div class="bip39-word"><span>06</span>zenith</div>
              </div>
            </div>
          </article>

          <article class="bento-card bento-span-4 reveal">
            <div>
              <span class="bento-tag bento-tag-pq">${b.hwTag}</span>
              <h3>${b.hwH3}</h3>
              <p>${b.hwP}</p>
            </div>
            <div class="bento-visual">
              <div class="stack-sm">
                <div class="domain-row domain-row-ok"><span class="mono">AndroidKeyStore</span><span class="status-badge status-ok">ACTIVE</span></div>
                <div class="domain-row"><span class="mono">Screen Capture</span><span class="status-badge status-pq">FLAG_SECURE</span></div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>

${renderAttachmentsSection(loc, { idPrefix: 'home', sectionClass: 'section-band section-band-fv' })}

    <section class="section-band" id="architecture">
      <div class="wrap">
        <div class="section-head reveal">
          <span class="eyebrow eyebrow-pq">${h.archEyebrow}</span>
          <h2>${h.archH2}</h2>
          <p class="lead">${h.archLead}</p>
        </div>

        <div class="diagram-shell reveal">
          <div class="diagram-legend">
            <div><strong>${h.archLegendTitle}</strong><span class="faint">${h.archLegendSub}</span></div>
            <div class="legend-pills">
              <span class="legend-pill"><span class="legend-dot legend-dot-vault"></span>${h.archL1}</span>
              <span class="legend-pill"><span class="legend-dot legend-dot-pq"></span>${h.archL2}</span>
              <span class="legend-pill"><span class="legend-dot legend-dot-verify"></span>${h.archL3}</span>
            </div>
          </div>

          <svg class="crypto-svg" viewBox="0 0 1120 420" role="img" aria-label="KalderaShield Cryptography &amp; Post-Quantum Architecture">
            <defs>
              <marker id="arrow-v-${loc.code}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1L10 5L0 9z" fill="#2dd4bf"/></marker>
              <marker id="arrow-p-${loc.code}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1L10 5L0 9z" fill="#818cf8"/></marker>
            </defs>
            <text x="20" y="34" class="svg-badge-text">LAYER A · LOCAL VAULT ENCRYPTION (AES-256-GCM · 0 B/s CLOUD)</text>
            <path d="M 244 114 L 306 114" class="svg-track"/><path d="M 244 114 L 306 114" class="svg-pulse-vault" marker-end="url(#arrow-v-${loc.code})"/>
            <path d="M 526 114 L 588 114" class="svg-track"/><path d="M 526 114 L 588 114" class="svg-pulse-vault" marker-end="url(#arrow-v-${loc.code})"/>
            <path d="M 808 114 L 870 114" class="svg-track"/><path d="M 808 114 L 870 114" class="svg-pulse-vault" marker-end="url(#arrow-v-${loc.code})"/>
            <g><rect x="20" y="56" width="224" height="116" rx="14" class="svg-node"/><text x="38" y="84" class="svg-badge-text">01 · INPUT</text><text x="38" y="110" class="svg-title">Master Key + Salt</text><text x="38" y="132" class="svg-sub">YubiKey / BIP-39</text><text x="38" y="150" class="svg-sub">Local RAM Only</text></g>
            <g><rect x="308" y="56" width="218" height="116" rx="14" class="svg-node-accent"/><text x="326" y="84" class="svg-badge-text">02 · KDF</text><text x="326" y="110" class="svg-title">Argon2id (RFC 9106)</text><text x="326" y="132" class="svg-sub">64 MiB · 4 iter</text><text x="326" y="150" class="svg-sub">2 lanes (Native)</text></g>
            <g><rect x="590" y="56" width="218" height="116" rx="14" class="svg-node"/><text x="608" y="84" class="svg-badge-text">03 · ISOLATION</text><text x="608" y="110" class="svg-title">HKDF-SHA256</text><text x="608" y="132" class="svg-sub">Per-Entry Subkey</text><text x="608" y="150" class="svg-sub">96-bit CSPRNG Nonce</text></g>
            <g><rect x="872" y="56" width="228" height="116" rx="14" class="svg-node-accent"/><text x="890" y="84" class="svg-badge-text">04 · AEAD STORE</text><text x="890" y="110" class="svg-title">AES-256-GCM</text><text x="890" y="132" class="svg-sub">Local SQLite OPFS</text><text x="890" y="150" class="svg-sub">AAD Integrity Tag</text></g>
            <line x1="20" y1="212" x2="1100" y2="212" stroke="rgba(148,163,184,0.18)" stroke-dasharray="6 6"/>
            <text x="20" y="248" class="svg-badge-pq">LAYER B · POST-QUANTUM TRANSPORT &amp; RELEASE SIGNING (v7.1.9+)</text>
            <path d="M 350 326 L 418 326" class="svg-track"/><path d="M 350 326 L 418 326" class="svg-pulse-pq" marker-end="url(#arrow-p-${loc.code})"/>
            <path d="M 730 326 L 798 326" class="svg-track"/><path d="M 730 326 L 798 326" class="svg-pulse-pq" marker-end="url(#arrow-p-${loc.code})"/>
            <g><rect x="20" y="268" width="330" height="118" rx="14" class="svg-node-pq"/><text x="38" y="296" class="svg-badge-pq">NIST FIPS 203 · TLS 1.3</text><text x="38" y="322" class="svg-title">X25519MLKEM768 Hybrid</text><text x="38" y="344" class="svg-sub">rustls + aws-lc-rs</text><text x="38" y="362" class="svg-sub">secp256r1MLKEM768</text></g>
            <g><rect x="420" y="268" width="310" height="118" rx="14" class="svg-node-pq"/><text x="438" y="296" class="svg-badge-pq">NIST FIPS 204 · SIGNATURE</text><text x="438" y="322" class="svg-title">ML-DSA-65 (.pqsig)</text><text x="438" y="344" class="svg-sub">SHA256SUMS + Manifest</text><text x="438" y="362" class="svg-sub">src-tauri/src/pq_sig.rs</text></g>
            <g><rect x="800" y="268" width="300" height="118" rx="14" class="svg-node"/><text x="818" y="296" class="svg-badge-text">SUPPLY CHAIN</text><text x="818" y="322" class="svg-title">Cosign + SLSA + .sig</text><text x="818" y="344" class="svg-sub">GitHub OIDC Keyless</text><text x="818" y="362" class="svg-sub">Dual Classical + PQ</text></g>
          </svg>
        </div>
      </div>
    </section>

    <section id="crypto-lab-section">
      <div class="wrap">
        <div class="section-head reveal">
          <span class="eyebrow">${h.labEyebrow}</span>
          <h2>${h.labH2}</h2>
          <p class="lead">${h.labLead}</p>
        </div>

        <div
          id="crypto-lab"
          class="lab-shell reveal"
          data-str-weak="${u.weak}"
          data-str-fair="${u.fair}"
          data-str-strong="${u.strong}"
          data-str-fortress="${u.fortress}"
          data-unit-instant="${u.instant.replace(/</g, '&lt;')}"
          data-unit-sec="${u.sec}"
          data-unit-min="${u.min}"
          data-unit-hr="${u.hr}"
          data-unit-day="${u.day}"
          data-unit-yr="${u.yr}"
          data-unit-kyr="${u.kyr}"
          data-unit-myr="${u.myr}"
          data-unit-byr="${u.byr}"
          data-unit-bits="${u.bits}">
          <div>
            <label for="lab-password-input" class="bento-tag">${h.labInputLabel}</label>
            <div class="lab-input-wrap">
              <input id="lab-password-input" class="lab-input" type="text" value="kaldera-granite-lattice-quartz-42" autocomplete="off" spellcheck="false" aria-label="${h.labInputLabel}">
              <button type="button" id="lab-toggle-vis" class="btn btn-secondary btn-sm" data-label-show="${h.labShow}" data-label-hide="${h.labHide}">${h.labHide}</button>
            </div>
            <p class="lab-warning" role="note">${h.labWarning}</p>
            <div class="lab-presets">
              <button type="button" class="btn btn-ghost btn-sm" data-gen-preset="16">${h.labPresets[0]}</button>
              <button type="button" class="btn btn-ghost btn-sm" data-gen-preset="20">${h.labPresets[1]}</button>
              <button type="button" class="btn btn-ghost btn-sm" data-gen-preset="24">${h.labPresets[2]}</button>
              <button type="button" class="btn btn-pq btn-sm" data-gen-preset="diceware">${h.labPresets[3]}</button>
            </div>
            <div class="lab-metrics">
              <div class="lab-stat"><span class="lab-stat-k">${h.labStats[0]}</span><span class="lab-stat-v" id="lab-entropy-val">—</span></div>
              <div class="lab-stat"><span class="lab-stat-k">${h.labStats[1]}</span><span class="lab-stat-v" id="lab-pool-val">—</span></div>
              <div class="lab-stat"><span class="lab-stat-k">${h.labStats[2]}</span><span class="lab-stat-v" id="lab-strength-val">—</span></div>
            </div>
            <p class="lab-entropy-note" id="lab-entropy-note" hidden>${h.labEntropyNote}</p>
          </div>

          <div class="lab-chart-panel">
            <div><h3>${h.labChartH3}</h3><p class="lab-note mt-sm">${h.labChartSub}</p></div>
            <div class="stack-md">
              <div class="lab-bar-row">
                <div class="lab-bar-head"><span class="lab-bar-name">KalderaShield · Argon2id (64 MiB, 4 iter)</span><span class="lab-bar-time" id="lab-time-argon">—</span></div>
                <svg class="lab-bar-svg" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect class="bar-bg" x="0" y="0" width="100" height="10" rx="5"/><rect id="lab-bar-argon" class="bar-fill-argon" x="0" y="0" width="96" height="10" rx="5"/></svg>
              </div>
              <div class="lab-bar-row">
                <div class="lab-bar-head"><span class="lab-bar-name">PBKDF2-HMAC-SHA256 (600,000 iter)</span><span class="lab-bar-time" id="lab-time-pbkdf">—</span></div>
                <svg class="lab-bar-svg" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect class="bar-bg" x="0" y="0" width="100" height="10" rx="5"/><rect id="lab-bar-pbkdf" class="bar-fill-pbkdf" x="0" y="0" width="70" height="10" rx="5"/></svg>
              </div>
              <div class="lab-bar-row">
                <div class="lab-bar-head"><span class="lab-bar-name">${h.labSha}</span><span class="lab-bar-time" id="lab-time-sha">—</span></div>
                <svg class="lab-bar-svg" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect class="bar-bg" x="0" y="0" width="100" height="10" rx="5"/><rect id="lab-bar-sha" class="bar-fill-sha" x="0" y="0" width="38" height="10" rx="5"/></svg>
              </div>
            </div>
            <p class="lab-note">${h.labNote}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="section-band" id="comparison">
      <div class="wrap stack-lg">
        <div class="reveal">
          <div class="section-head"><span class="eyebrow eyebrow-pq">${h.specEyebrow}</span><h2>${h.specH2}</h2></div>
          <div class="table-card"><div class="table-scroll">
            <table class="rich-table">
              <thead><tr><th>${h.specCols[0]}</th><th>${h.specCols[1]}</th><th>${h.specCols[2]}</th><th>${h.specCols[3]}</th></tr></thead>
              <tbody>
                <tr><th scope="row">KDF</th><td><span class="algo-pill">Argon2id</span> · RFC 9106</td><td class="mono">64 MiB · 4 iter · 2 lanes (Native)</td><td>GPU / ASIC brute-force defense</td></tr>
                <tr><th scope="row">AEAD</th><td><span class="algo-pill">AES-256-GCM</span> + HKDF-SHA256</td><td class="mono">256-bit key · 96-bit nonce · AAD</td><td>Per-entry confidentiality &amp; integrity</td></tr>
                <tr><th scope="row">Hybrid TLS 1.3</th><td><span class="algo-pill algo-pill-pq">ML-KEM-768</span> · NIST FIPS 203</td><td class="mono">X25519MLKEM768 · secp256r1MLKEM768</td><td>Harvest Now, Decrypt Later defense</td></tr>
                <tr><th scope="row">Release Signing</th><td><span class="algo-pill algo-pill-pq">ML-DSA-65</span> · NIST FIPS 204</td><td class="mono">.pqsig binary &amp; manifest verification</td><td>Quantum-resistant authenticity</td></tr>
                <tr><th scope="row">Supply Chain</th><td><span class="algo-pill">Cosign OIDC</span> + Tauri Ed25519</td><td class="mono">SHA256SUMS.txt · .sigstore.json · .sig</td><td>Keyless provenance attestation</td></tr>
                <tr><th scope="row">Recovery &amp; 2FA</th><td><span class="algo-pill">BIP-39</span> + WebAuthn + TOTP</td><td class="mono">24 words (256-bit) · RFC 6238</td><td>Offline vault recovery &amp; hardware MFA</td></tr>
              </tbody>
            </table>
          </div></div>
        </div>

        <div class="reveal">
          <div class="section-head"><span class="eyebrow">${h.compEyebrow}</span><h2>${h.compH2}</h2></div>
          <div class="table-card"><div class="table-scroll">
            <table class="rich-table">
              <thead><tr><th>${h.compCols[0]}</th><th class="col-ks">${h.compCols[1]}</th><th>${h.compCols[2]}</th><th>${h.compCols[3]}</th></tr></thead>
              <tbody>
${compRowsHtml}
              </tbody>
            </table>
          </div></div>
        </div>
      </div>
    </section>

    <section id="video">
      <div class="wrap">
        <div class="section-head section-head-center reveal">
          <span class="eyebrow">${h.videoEyebrow}</span>
          <h2>${h.videoH2}</h2>
          <p class="lead">${h.videoLead}</p>
        </div>
        <div class="video-frame reveal">
          <video class="video-el" controls preload="metadata" playsinline poster="/assets/images/video-poster.webp">
            <source src="/assets/video/kalderashield-promo.mp4" type="video/mp4">
${tracksHtml}
          </video>
          <div class="video-meta"><span>${h.videoMeta}</span><span class="mono">12 WebVTT Tracks</span></div>
        </div>
      </div>
    </section>

    <section class="section-band" id="downloads">
      <div class="wrap">
        <div class="section-head reveal">
          <span class="eyebrow">${h.dlEyebrow}</span>
          <h2>${h.dlH2}</h2>
          <p class="lead">${h.dlLead}</p>
        </div>

        <div class="hub-grid hub-grid-2">
          <article class="hub-card hub-card-featured reveal">
            <div><span class="status-badge status-ok">SIGNED</span><h3 class="mt-md">Linux Desktop</h3><p class="muted mt-sm">AppImage, DEB, RPM · Tauri .sig, Cosign &amp; ML-DSA-65 .pqsig.</p></div>
            <a class="btn btn-primary btn-sm" href="${dlHref}#dl-linux">${loc.nav.download}</a>
          </article>
          <article class="hub-card hub-card-featured reveal">
            <div><span class="status-badge status-ok">MICROSOFT STORE · SIGNED</span><h3 class="mt-md">Windows 10 / 11</h3><div class="warn-note mt-sm">${h.winWarn}</div></div>
            <div class="btn-row">
              <a class="btn btn-primary btn-sm" href="https://apps.microsoft.com/detail/9P5HS0KS6JXH" target="_blank" rel="noopener noreferrer">${h.ctaMsStore}</a>
              <a class="btn btn-secondary btn-sm" href="${dlHref}#dl-windows">${loc.nav.download}</a>
            </div>
          </article>
          <article class="hub-card reveal">
            <div><span class="status-badge status-warn">${loc.macos.badge}</span><h3 class="mt-md">${loc.macos.cardTitle}</h3><div class="warn-note mt-sm">${loc.macos.warn}</div></div>
            <div class="btn-row">
              <a class="btn btn-secondary btn-sm" href="https://github.com/hafgit99/kalderashield/releases/download/v${config.release.desktop}/KalderaShield_${config.release.desktop}_x64.dmg" target="_blank" rel="noopener noreferrer">${loc.macos.ctaDmg}</a>
              <a class="btn btn-ghost btn-sm" href="${dlHref}#macos-guide">${loc.macos.ctaGuide}</a>
            </div>
          </article>
          <article class="hub-card hub-card-featured reveal">
            <div><span class="status-badge status-ok">OFFICIAL STORES</span><h3 class="mt-md">Chrome · Brave · Edge · Firefox · Android</h3><p class="muted mt-sm">Chrome Web Store &amp; Mozilla Add-ons v${config.release.extension} + Signed Multi-ABI Android APKs.</p></div>
            <div class="btn-row">
              <a class="btn btn-primary btn-sm" href="https://chromewebstore.google.com/detail/kalderashield/oaeaklikcpdikgdeopmfibjljpdhjbfk" target="_blank" rel="noopener noreferrer">${h.ctaChrome}</a>
              <a class="btn btn-secondary btn-sm" href="https://addons.mozilla.org/firefox/addon/kalderashield-extension/" target="_blank" rel="noopener noreferrer">${h.ctaAmo}</a>
              <a class="btn btn-ghost btn-sm" href="${dlHref}#dl-android">Android APK</a>
            </div>
          </article>
        </div>

        <div class="terminal-card reveal">
          <div class="terminal-head">
            <span>verify-release.sh · SHA-256 + ML-DSA-65 (.pqsig)</span>
            <button type="button" class="terminal-copy" data-copy-target="verify-cmd" data-copied-label="${h.copiedBtn}">${h.copyBtn}</button>
          </div>
          <pre id="verify-cmd" class="terminal-code" data-copy-raw="curl -fsSLO https://github.com/hafgit99/kalderashield/releases/latest/download/SHA256SUMS.txt
curl -fsSLO https://github.com/hafgit99/kalderashield/releases/latest/download/SHA256SUMS.txt.pqsig
sha256sum -c --ignore-missing SHA256SUMS.txt"><span class="t-prompt">$</span> curl -fsSLO https://github.com/hafgit99/kalderashield/releases/latest/download/SHA256SUMS.txt
<span class="t-prompt">$</span> curl -fsSLO https://github.com/hafgit99/kalderashield/releases/latest/download/SHA256SUMS.txt.pqsig
<span class="t-prompt">$</span> sha256sum -c --ignore-missing SHA256SUMS.txt</pre>
        </div>
      </div>
    </section>

    <section id="transparency">
      <div class="wrap stack-lg">
        <div class="audit-banner reveal">
          <div>
            <span class="eyebrow eyebrow-warn">${h.transEyebrow}</span>
            <h2>${h.transH2}</h2>
            <p class="muted mt-md">${h.transP}</p>
            <div class="btn-row mt-md">
              <a class="btn btn-secondary btn-sm" href="${signHref}">${loc.footerLinks.signing}</a>
              <a class="btn btn-secondary btn-sm" href="https://github.com/hafgit99/kalderashield/blob/main/SECURITY.md" target="_blank" rel="noopener noreferrer">SECURITY.md</a>
            </div>
          </div>
          <ul class="audit-checklist">
            <li><svg class="audit-icon-ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg><span>${formatCount(config.claims.tests)} unit + ${config.claims.rustTests} Rust + ${config.claims.fuzzTests} fuzz tests</span></li>
            <li><svg class="audit-icon-pq" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg><span>NIST FIPS 203 ML-KEM-768 + FIPS 204 ML-DSA-65</span></li>
            <li><svg class="audit-icon-ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg><span>Apache-2.0 · OpenSSF Best Practices #14390</span></li>
            <li><svg class="audit-icon-warn" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg><span>${h.auditPill}</span></li>
          </ul>
        </div>

        <div class="cta-card reveal">
          <span class="eyebrow">${h.ctaEyebrow}</span>
          <h2>${h.ctaH2}</h2>
          <p class="lead">${h.ctaP}</p>
          <div class="btn-row">
            <a class="btn btn-primary btn-lg" href="${dlHref}">${h.ctaPrimary}</a>
            <a class="btn btn-secondary btn-lg" href="https://github.com/hafgit99/kalderashield" target="_blank" rel="noopener noreferrer">${h.ctaGithub}</a>
          </div>
        </div>
      </div>
    </section>`;

  return {
    lang: loc.code,
    routePath: '/',
    activeNav: '',
    title: h.title,
    description: h.desc,
    includeCryptoLab: true,
    jsonLd,
    bodyHtml,
  };
}

module.exports = { renderHome };
