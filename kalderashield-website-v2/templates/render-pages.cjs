'use strict';

/**
 * KalderaShield v2 — 12-Language Inner & Legal Pages Renderer
 * Renders /urun/, /eklenti/, /guvenlik/, /download/, /sss/,
 * /privacy.html, /terms.html, /code-signing-policy.html, and /404.html
 */

const { LOCALES, localePath } = require('../i18n/locales.cjs');
const { config, formatCount } = require('../scripts/site-config.cjs');
const LEGAL_CONTENT = require('../i18n/legal-content.json');
const { renderAttachmentsSection } = require('./render-attachments-3d.cjs');

/**
 * Turns one of the localized rich-text strings (`winWarn` carries `<strong>`
 * and `<code>`) into plain text for the FAQ answer and its JSON-LD twin.
 *
 * Removing tags with a single `replace` is the classic incomplete sanitiser:
 * `<scr<script>ipt>` loses the inner match and leaves `<script>` behind. The
 * loop repeats until a pass removes nothing, and the final escape makes any
 * surviving angle bracket literal text rather than markup. The input is our own
 * translation file, so this is defence in depth rather than a boundary check --
 * but a sanitiser that is only correct because of where it is called is a
 * sanitiser that breaks when it is called somewhere else.
 */
function stripHtmlTags(value) {
  let current = String(value);
  let previous;
  do {
    previous = current;
    current = current.replace(/<[^>]*>/g, '');
  } while (current !== previous);
  return current.replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function pageHero(loc, crumb, eyebrow, h1, lead, extraHtml = '') {
  return `    <section class="page-hero">
      <div class="hero-backdrop" aria-hidden="true"></div>
      <div class="wrap">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="${localePath(loc.code, '/')}">${loc.homeLabel}</a>
          <span>/</span>
          <span>${crumb}</span>
        </nav>
        <div class="section-head">
          <span class="eyebrow">${eyebrow}</span>
          <h1>${h1}</h1>
          <p class="lead">${lead}</p>${extraHtml}
        </div>
      </div>
    </section>`;
}

function renderUrun(lang) {
  const loc = LOCALES[lang] || LOCALES.en;
  const p = loc.pages.urun;
  const h = loc.home;
  const imgs = [
    { src: '/assets/images/app-vault.webp', tab: h.tabPanels[0] },
    { src: '/assets/images/app-item-editor.webp', tab: h.tabPanels[4] },
    { src: '/assets/images/app-passkey.webp', tab: h.tabPanels[2] },
    { src: '/assets/images/app-audit.webp', tab: h.tabPanels[3] },
    { src: '/assets/images/app-backup.webp', tab: h.tabPanels[5] },
  ];

  const splits = imgs
    .map((item, idx) => {
      const band = idx % 2 === 1 ? ' class="section-band"' : '';
      const rev = idx % 2 === 1 ? ' feature-split-rev' : '';
      const pts = item.tab.pts
        .map(
          (pt) =>
            `              <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg><span>${pt}</span></li>`
        )
        .join('\n');
      return `    <section${band}>
      <div class="wrap">
        <div class="feature-split${rev} reveal">
          <div class="showcase-info">
            <span class="bento-tag">${item.tab.tag}</span>
            <h2>${item.tab.h3}</h2>
            <p class="lead">${item.tab.p}</p>
            <ul class="showcase-points">
${pts}
            </ul>
          </div>
          <div class="feature-split-media">
            <div class="device-frame"><div class="device-screen">
              <img src="${item.src}" alt="${item.tab.h3}" width="1280" height="800" loading="lazy">
            </div></div>
          </div>
        </div>
      </div>
    </section>`;
    })
    .join('\n\n');

  const bodyHtml = `${pageHero(
    loc,
    loc.nav.urun,
    `v${config.release.desktop} · Apache-2.0`,
    p.h1,
    p.lead,
    `\n          <div class="btn-row mt-md"><a class="btn btn-primary" href="${localePath(loc.code, '/download/')}">${loc.ctaBtn}</a><a class="btn btn-secondary" href="${localePath(loc.code, '/eklenti/')}">${loc.nav.eklenti}</a></div>`
  )}
${splits}

${renderAttachmentsSection(loc, { idPrefix: 'urun', sectionClass: 'section-band section-band-fv surface-dark' })}

    <section class="section-band">
      <div class="wrap">
        <div class="hub-grid reveal">
          <div class="device-frame"><div class="device-screen"><img src="/assets/images/app-generator.webp" alt="KalderaShield Generator" width="1280" height="800" loading="lazy"></div></div>
          <div class="device-frame"><div class="device-screen"><img src="/assets/images/app-security.webp" alt="KalderaShield Security &amp; PQ" width="1280" height="800" loading="lazy"></div></div>
          <div class="device-frame"><div class="device-screen"><img src="/assets/images/app-settings.webp" alt="KalderaShield Settings" width="1280" height="800" loading="lazy"></div></div>
        </div>
      </div>
    </section>`;

  return { lang: loc.code, routePath: '/urun/', activeNav: 'urun', title: p.title, description: p.desc, bodyHtml };
}

function renderEklenti(lang) {
  const loc = LOCALES[lang] || LOCALES.en;
  const p = loc.pages.eklenti;
  const h = loc.home;
  const extPanel = h.tabPanels[1];

  const bodyHtml = `${pageHero(
    loc,
    loc.nav.eklenti,
    `Chrome Web Store & Mozilla AMO v${config.release.extension} · Manifest V3`,
    p.h1,
    p.lead,
    `\n          <div class="btn-row mt-md"><a class="btn btn-primary btn-lg" href="https://chromewebstore.google.com/detail/kalderashield/oaeaklikcpdikgdeopmfibjljpdhjbfk" target="_blank" rel="noopener noreferrer">${h.ctaChrome}</a><a class="btn btn-secondary btn-lg" href="https://addons.mozilla.org/firefox/addon/kalderashield-extension/" target="_blank" rel="noopener noreferrer">${h.ctaAmo}</a><a class="btn btn-ghost btn-lg" href="https://github.com/hafgit99/kalderashield/releases/latest" target="_blank" rel="noopener noreferrer">Offline ZIP · Safari</a></div>`
  )}
    <section class="section-band">
      <div class="wrap">
        <div class="doc-grid reveal">
          <article class="doc-card">
            <div class="device-frame">
              <div class="device-topbar">
                <div class="device-dots" aria-hidden="true"><span class="device-dot device-dot-r"></span><span class="device-dot device-dot-y"></span><span class="device-dot device-dot-g"></span></div>
                <span class="device-title">ext-popup · Native Messaging</span>
              </div>
              <div class="device-screen"><img src="/assets/images/ext-popup-1280x800.png" alt="KalderaShield Extension Popup &amp; Autofill" width="1280" height="800"></div>
            </div>
            <h3>${extPanel.h3}</h3>
            <p class="muted">${extPanel.p}</p>
          </article>
          <article class="doc-card">
            <div class="device-frame">
              <div class="device-topbar">
                <div class="device-dots" aria-hidden="true"><span class="device-dot device-dot-r"></span><span class="device-dot device-dot-y"></span><span class="device-dot device-dot-g"></span></div>
                <span class="device-title">ext-generator · CSPRNG</span>
              </div>
              <div class="device-screen"><img src="/assets/images/ext-generator-1280x800.png" alt="KalderaShield Extension Password Generator" width="1280" height="800"></div>
            </div>
            <h3>${h.tabPanels[4].h3}</h3>
            <p class="muted">${h.tabPanels[4].p}</p>
          </article>
        </div>
      </div>
    </section>

    <section>
      <div class="wrap">
        <div class="table-card reveal"><div class="table-scroll">
          <table class="rich-table">
            <thead><tr><th>Browser</th><th>Channel</th><th>Status</th><th>Link</th></tr></thead>
            <tbody>
              <tr><th scope="row">Chrome / Brave / Edge / Vivaldi</th><td>Chrome Web Store</td><td><span class="cell-badge cell-yes">Live · Official Store Auto-Updates</span></td><td><a class="btn btn-primary btn-sm" href="https://chromewebstore.google.com/detail/kalderashield/oaeaklikcpdikgdeopmfibjljpdhjbfk" target="_blank" rel="noopener noreferrer">${h.ctaChrome}</a></td></tr>
              <tr><th scope="row">Mozilla Firefox</th><td>Mozilla Add-ons (AMO)</td><td><span class="cell-badge cell-yes">Live · Signed Auto-Updates</span></td><td><a class="btn btn-primary btn-sm" href="https://addons.mozilla.org/firefox/addon/kalderashield-extension/" target="_blank" rel="noopener noreferrer">${h.ctaAmo}</a></td></tr>
              <tr><th scope="row">Chromium Offline / Sideload</th><td>GitHub Release ZIP (MV3)</td><td><span class="cell-badge cell-partial">Deterministic ID Bundle</span></td><td><a class="btn btn-secondary btn-sm" href="https://github.com/hafgit99/kalderashield/releases/latest" target="_blank" rel="noopener noreferrer">GitHub ZIP</a></td></tr>
              <tr><th scope="row">Apple Safari</th><td>Safari Web Extension</td><td><span class="cell-badge cell-partial">Bundle Ready (macOS)</span></td><td><a class="btn btn-ghost btn-sm" href="${localePath(loc.code, '/download/')}">${loc.nav.download}</a></td></tr>
            </tbody>
          </table>
        </div></div>
      </div>
    </section>`;

  return { lang: loc.code, routePath: '/eklenti/', activeNav: 'eklenti', title: p.title, description: p.desc, bodyHtml };
}

function renderGuvenlik(lang) {
  const loc = LOCALES[lang] || LOCALES.en;
  const p = loc.pages.guvenlik;
  const h = loc.home;
  const u = h.labUnits;

  const bodyHtml = `${pageHero(loc, loc.nav.guvenlik, 'NIST FIPS 203 & 204 · Apache-2.0', p.h1, p.lead)}
    <section class="section-band">
      <div class="wrap">
        <div class="hub-grid reveal">
          <article class="hub-card hub-card-featured">
            <div><span class="bento-tag bento-tag-pq">NIST FIPS 203 · TLS 1.3</span><h3 class="mt-sm">ML-KEM-768 Hybrid TLS</h3><p class="muted mt-sm"><code>src-tauri/src/pq_tls.rs</code> · <code>X25519MLKEM768</code> + <code>secp256r1MLKEM768</code> via <code>rustls</code> &amp; <code>aws-lc-rs</code>.</p></div>
            <span class="hub-meta">Harvest Now, Decrypt Later Defense</span>
          </article>
          <article class="hub-card hub-card-featured">
            <div><span class="bento-tag bento-tag-pq">NIST FIPS 204 · SIGNING</span><h3 class="mt-sm">ML-DSA-65 (.pqsig)</h3><p class="muted mt-sm"><code>src-tauri/src/pq_sig.rs</code> verifies release checksums and update manifests alongside Ed25519 &amp; Cosign.</p></div>
            <span class="hub-meta">Dual Classical + PQ Verification</span>
          </article>
          <article class="hub-card">
            <div><span class="bento-tag">RFC 9106 · AEAD</span><h3 class="mt-sm">Argon2id + AES-256-GCM</h3><p class="muted mt-sm">Native <code>64 MiB / 4 iter / 2 lanes</code> KDF + per-entry <code>HKDF-SHA256</code> derived 256-bit AEAD keys, plus up to <strong>250 MB</strong> local encrypted file attachments per card (<code>AAD v1</code>).</p></div>
            <span class="hub-meta">0 B/s Cloud Vault Traffic</span>
          </article>
        </div>
      </div>
    </section>

    <section id="crypto-lab-section">
      <div class="wrap">
        <div class="section-head reveal"><span class="eyebrow">${h.labEyebrow}</span><h2>${h.labH2}</h2><p class="lead">${h.labLead}</p></div>
        <div
          id="crypto-lab"
          class="lab-shell reveal"
          data-str-weak="${u.weak}" data-str-fair="${u.fair}" data-str-strong="${u.strong}" data-str-fortress="${u.fortress}"
          data-unit-instant="${u.instant.replace(/</g, '&lt;')}" data-unit-sec="${u.sec}" data-unit-min="${u.min}" data-unit-hr="${u.hr}"
          data-unit-day="${u.day}" data-unit-yr="${u.yr}" data-unit-kyr="${u.kyr}" data-unit-myr="${u.myr}" data-unit-byr="${u.byr}" data-unit-bits="${u.bits}">
          <div>
            <label for="lab-password-input" class="bento-tag">${h.labInputLabel}</label>
            <div class="lab-input-wrap">
              <input id="lab-password-input" class="lab-input" type="text" value="obsidian-lattice-falcon-prism-73" autocomplete="off" spellcheck="false" aria-label="${h.labInputLabel}">
              <button type="button" id="lab-toggle-vis" class="btn btn-secondary btn-sm" data-label-show="${h.labShow}" data-label-hide="${h.labHide}">${h.labHide}</button>
            </div>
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
          </div>
          <div class="lab-chart-panel">
            <div><h3>${h.labChartH3}</h3><p class="lab-note mt-sm">${h.labChartSub}</p></div>
            <div class="stack-md">
              <div class="lab-bar-row"><div class="lab-bar-head"><span class="lab-bar-name">KalderaShield · Argon2id (64 MiB, 4 iter)</span><span class="lab-bar-time" id="lab-time-argon">—</span></div><svg class="lab-bar-svg" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect class="bar-bg" x="0" y="0" width="100" height="10" rx="5"/><rect id="lab-bar-argon" class="bar-fill-argon" x="0" y="0" width="96" height="10" rx="5"/></svg></div>
              <div class="lab-bar-row"><div class="lab-bar-head"><span class="lab-bar-name">PBKDF2-HMAC-SHA256 (600,000 iter)</span><span class="lab-bar-time" id="lab-time-pbkdf">—</span></div><svg class="lab-bar-svg" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect class="bar-bg" x="0" y="0" width="100" height="10" rx="5"/><rect id="lab-bar-pbkdf" class="bar-fill-pbkdf" x="0" y="0" width="70" height="10" rx="5"/></svg></div>
              <div class="lab-bar-row"><div class="lab-bar-head"><span class="lab-bar-name">${h.labSha}</span><span class="lab-bar-time" id="lab-time-sha">—</span></div><svg class="lab-bar-svg" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect class="bar-bg" x="0" y="0" width="100" height="10" rx="5"/><rect id="lab-bar-sha" class="bar-fill-sha" x="0" y="0" width="38" height="10" rx="5"/></svg></div>
            </div>
            <p class="lab-note">${h.labNote}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="section-band surface-dark">
      <div class="wrap">
        <div class="audit-banner reveal">
          <div>
            <span class="eyebrow eyebrow-warn">${h.transEyebrow}</span>
            <h2>${h.transH2}</h2>
            <p class="muted mt-md">${h.transP}</p>
            <div class="btn-row mt-md">
              <a class="btn btn-primary btn-sm" href="${localePath(loc.code, '/code-signing-policy.html')}">${loc.footerLinks.signing}</a>
              <a class="btn btn-secondary btn-sm" href="https://github.com/hafgit99/kalderashield/blob/main/SECURITY.md" target="_blank" rel="noopener noreferrer">SECURITY.md</a>
            </div>
          </div>
          <ul class="audit-checklist">
            <li><svg class="audit-icon-ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg><span>${formatCount(config.claims.tests)} unit + ${config.claims.rustTests} Rust + ${config.claims.fuzzTests} fuzz tests</span></li>
            <li><svg class="audit-icon-pq" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg><span>ML-KEM-768 + ML-DSA-65 (.pqsig)</span></li>
            <li><svg class="audit-icon-warn" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg><span>${h.auditPill}</span></li>
          </ul>
        </div>
      </div>
    </section>`;

  return { lang: loc.code, routePath: '/guvenlik/', activeNav: 'guvenlik', title: p.title, description: p.desc, includeCryptoLab: true, bodyHtml };
}

function renderDownload(lang) {
  const loc = LOCALES[lang] || LOCALES.en;
  const p = loc.pages.download;
  const h = loc.home;
  const m = loc.macos;
  const g = m.guide;
  const ver = config.release.desktop;
  const releaseBase = `https://github.com/hafgit99/kalderashield/releases/download/v${ver}`;
  const macDmgFile = `KalderaShield_${ver}_x64.dmg`;
  const macDmgUrl = `${releaseBase}/${macDmgFile}`;
  const macSumsUrl = `${releaseBase}/SHA256SUMS-MacOs.txt`;
  const macGuideUrl = `${releaseBase}/${m.guideFile}`;
  const macNotesEnUrl = `${releaseBase}/USAGE-MacOs.txt`;
  const macNotesTrUrl = `${releaseBase}/KULLANIM-MacOs.txt`;

  const macStep2Html = g.step2Items.map((item) => `<li>${item}</li>`).join('\n                ');
  const macSequoiaHtml = g.step3SequoiaItems.map((item) => `<li>${item}</li>`).join('\n                ');
  const macSonomaHtml = g.step3SonomaItems.map((item) => `<li>${item}</li>`).join('\n                ');
  const macNotesHtml = g.step4Notes.map((item) => `<li>${item}</li>`).join('\n                ');

  const bodyHtml = `${pageHero(loc, loc.nav.download, `v${ver} · Apache-2.0 · ML-DSA-65 + Cosign`, p.h1, p.lead)}
    <section class="section-band">
      <div class="wrap">
        <div class="hub-grid">
          <article class="hub-card hub-card-featured reveal" id="dl-linux">
            <div><span class="status-badge status-ok">SIGNED</span><h3 class="mt-md">Linux Desktop</h3><p class="muted mt-sm">AppImage, Debian/Ubuntu <code>.deb</code>, Fedora/RHEL <code>.rpm</code> · Tauri <code>.sig</code> + Cosign + ML-DSA-65 <code>.pqsig</code>.</p></div>
            <div class="hub-links"><a class="btn btn-primary btn-sm" href="https://github.com/hafgit99/kalderashield/releases/latest" target="_blank" rel="noopener noreferrer">GitHub Releases</a><span class="hub-meta">AppImage · DEB · RPM · install.sh</span></div>
          </article>
          <article class="hub-card hub-card-featured reveal" id="dl-windows">
            <div><span class="status-badge status-ok">MICROSOFT STORE · SIGNED</span><h3 class="mt-md">Windows 10 / 11</h3><div class="warn-note mt-sm">${h.winWarn}</div></div>
            <div class="hub-links">
              <div class="btn-row">
                <a class="btn btn-primary btn-sm" href="https://apps.microsoft.com/detail/9P5HS0KS6JXH" target="_blank" rel="noopener noreferrer">${h.ctaMsStore}</a>
                <a class="btn btn-secondary btn-sm" href="https://github.com/hafgit99/kalderashield/releases/latest" target="_blank" rel="noopener noreferrer">GitHub Releases</a>
                <a class="btn btn-ghost btn-sm" href="${localePath(loc.code, '/code-signing-policy.html')}">${loc.footerLinks.signing}</a>
              </div>
              <span class="hub-meta">Microsoft Store (Signed MSIX) · NSIS · MSI · Portable</span>
            </div>
          </article>
          <article class="hub-card reveal" id="dl-android">
            <div><span class="status-badge status-ok">SIGNED MULTI-ABI</span><h3 class="mt-md">Android Mobile</h3><p class="muted mt-sm">AndroidKeyStore, Credential Manager Passkeys &amp; <code>FLAG_SECURE</code>.</p></div>
            <div class="hub-links"><a class="btn btn-secondary btn-sm" href="https://github.com/hafgit99/kalderashield/releases/latest" target="_blank" rel="noopener noreferrer">Android APK</a><span class="hub-meta">universal · arm64-v8a · armeabi-v7a · x86_64</span></div>
          </article>
          <article class="hub-card hub-card-featured reveal" id="dl-firefox">
            <div><span class="status-badge status-ok">OFFICIAL STORE</span><h3 class="mt-md">Firefox Extension (AMO)</h3><p class="muted mt-sm">Mozilla-signed official store listing with automatic updates (v${config.release.extension}).</p></div>
            <div class="hub-links"><a class="btn btn-primary btn-sm" href="https://addons.mozilla.org/firefox/addon/kalderashield-extension/" target="_blank" rel="noopener noreferrer">${h.ctaAmo}</a><span class="hub-meta">addons.mozilla.org</span></div>
          </article>
          <article class="hub-card hub-card-featured reveal" id="dl-chromium">
            <div><span class="status-badge status-ok">OFFICIAL STORE</span><h3 class="mt-md">Chrome · Brave · Edge · Safari</h3><p class="muted mt-sm">Live on the official Chrome Web Store (v${config.release.extension}) with automatic updates; Edge and Safari bundles on GitHub Releases.</p></div>
            <div class="hub-links"><a class="btn btn-primary btn-sm" href="https://chromewebstore.google.com/detail/kalderashield/oaeaklikcpdikgdeopmfibjljpdhjbfk" target="_blank" rel="noopener noreferrer">Install from Chrome Web Store</a><span class="hub-meta">chromewebstore.google.com · Manifest V3</span></div>
          </article>
          <article class="hub-card reveal" id="dl-macos">
            <div><span class="status-badge status-warn">${m.badge}</span><h3 class="mt-md">${m.cardTitle}</h3><div class="warn-note mt-sm">${m.warn}</div></div>
            <div class="hub-links">
              <div class="btn-row">
                <a class="btn btn-primary btn-sm" href="${macDmgUrl}" target="_blank" rel="noopener noreferrer">${m.ctaDmg}</a>
                <a class="btn btn-secondary btn-sm" href="${macSumsUrl}" target="_blank" rel="noopener noreferrer">${m.ctaChecksums}</a>
                <a class="btn btn-ghost btn-sm" href="#macos-guide">${m.ctaGuide}</a>
                <a class="btn btn-ghost btn-sm" href="${macGuideUrl}" target="_blank" rel="noopener noreferrer">${m.guideFile}</a>
              </div>
              <span class="hub-meta">${m.meta}</span>
            </div>
          </article>
        </div>

        <div class="terminal-card reveal">
          <div class="terminal-head">
            <span>verify-release.sh · SHA-256 + ML-DSA-65 (.pqsig) + Cosign</span>
            <button type="button" class="terminal-copy" data-copy-target="dl-verify-cmd" data-copied-label="${h.copiedBtn}">${h.copyBtn}</button>
          </div>
          <pre id="dl-verify-cmd" class="terminal-code" data-copy-raw="curl -fsSLO https://github.com/hafgit99/kalderashield/releases/latest/download/SHA256SUMS.txt
curl -fsSLO https://github.com/hafgit99/kalderashield/releases/latest/download/SHA256SUMS.txt.pqsig
curl -fsSLO https://github.com/hafgit99/kalderashield/releases/latest/download/SHA256SUMS.txt.sigstore.json
sha256sum -c --ignore-missing SHA256SUMS.txt"><span class="t-prompt">$</span> curl -fsSLO https://github.com/hafgit99/kalderashield/releases/latest/download/SHA256SUMS.txt
<span class="t-prompt">$</span> curl -fsSLO https://github.com/hafgit99/kalderashield/releases/latest/download/SHA256SUMS.txt.pqsig
<span class="t-prompt">$</span> curl -fsSLO https://github.com/hafgit99/kalderashield/releases/latest/download/SHA256SUMS.txt.sigstore.json
<span class="t-prompt">$</span> sha256sum -c --ignore-missing SHA256SUMS.txt</pre>
        </div>

        <div class="macos-guide-section reveal" id="macos-guide">
          <div class="section-head">
            <span class="eyebrow eyebrow-warn">${g.eyebrow}</span>
            <h2>${g.h2}</h2>
            <p class="lead">${g.lead}</p>
          </div>

          <div class="macos-guide-grid">
            <article class="macos-guide-card macos-guide-card-wide">
              <h3>${g.step1Title}</h3>
              <p class="muted">${g.step1Desc}</p>
              <div class="terminal-card">
                <div class="terminal-head">
                  <span>SHA256SUMS-MacOs.txt</span>
                  <button type="button" class="terminal-copy" data-copy-target="dl-macos-sha-cmd" data-copied-label="${h.copiedBtn}">${h.copyBtn}</button>
                </div>
                <pre id="dl-macos-sha-cmd" class="terminal-code" data-copy-raw="curl -fsSLO ${macDmgUrl}
curl -fsSLO ${macSumsUrl}
shasum -a 256 -c SHA256SUMS-MacOs.txt"><span class="t-prompt">$</span> curl -fsSLO ${macDmgUrl}
<span class="t-prompt">$</span> curl -fsSLO ${macSumsUrl}
<span class="t-prompt">$</span> shasum -a 256 -c SHA256SUMS-MacOs.txt</pre>
              </div>
              <p class="muted">${g.step1Expected}</p>
            </article>

            <article class="macos-guide-card">
              <h3>${g.step2Title}</h3>
              <ol class="macos-guide-list">
                ${macStep2Html}
              </ol>
            </article>

            <article class="macos-guide-card">
              <h3>${g.step4Title}</h3>
              <p class="muted">${g.step4RosettaDesc}</p>
              <div class="terminal-card">
                <div class="terminal-head">
                  <span>Rosetta 2 (Apple Silicon)</span>
                  <button type="button" class="terminal-copy" data-copy-target="dl-macos-rosetta-cmd" data-copied-label="${h.copiedBtn}">${h.copyBtn}</button>
                </div>
                <pre id="dl-macos-rosetta-cmd" class="terminal-code" data-copy-raw="softwareupdate --install-rosetta --agree-to-license"><span class="t-prompt">$</span> softwareupdate --install-rosetta --agree-to-license</pre>
              </div>
              <ul class="macos-guide-list">
                ${macNotesHtml}
              </ul>
            </article>

            <article class="macos-guide-card macos-guide-card-wide">
              <h3>${g.step3Title}</h3>
              <div class="macos-guide-grid">
                <div>
                  <h4>${g.step3SequoiaTitle}</h4>
                  <ol class="macos-guide-list mt-sm">
                    ${macSequoiaHtml}
                  </ol>
                </div>
                <div>
                  <h4>${g.step3SonomaTitle}</h4>
                  <ol class="macos-guide-list mt-sm">
                    ${macSonomaHtml}
                  </ol>
                </div>
              </div>
              <h4>${g.step3TermTitle}</h4>
              <div class="terminal-card">
                <div class="terminal-head">
                  <span>Terminal · Gatekeeper / Quarantine</span>
                  <button type="button" class="terminal-copy" data-copy-target="dl-macos-xattr-cmd" data-copied-label="${h.copiedBtn}">${h.copyBtn}</button>
                </div>
                <pre id="dl-macos-xattr-cmd" class="terminal-code" data-copy-raw="xattr -dr com.apple.quarantine /Applications/KalderaShield.app
open /Applications/KalderaShield.app"><span class="t-prompt">$</span> xattr -dr com.apple.quarantine /Applications/KalderaShield.app
<span class="t-prompt">$</span> open /Applications/KalderaShield.app</pre>
              </div>
              <p class="warn-note">${g.step3TermNote}</p>
              <div class="btn-row">
                <a class="btn btn-secondary btn-sm" href="${macNotesEnUrl}" target="_blank" rel="noopener noreferrer">${g.ctaNotesEn}</a>
                <a class="btn btn-secondary btn-sm" href="${macNotesTrUrl}" target="_blank" rel="noopener noreferrer">${g.ctaNotesTr}</a>
                <a class="btn btn-secondary btn-sm" href="${macSumsUrl}" target="_blank" rel="noopener noreferrer">${m.ctaChecksums}</a>
                <a class="btn btn-ghost btn-sm" href="${localePath(loc.code, '/code-signing-policy.html')}">${g.ctaPolicy}</a>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>`;

  const jsonLd = {
    '@type': 'SoftwareApplication',
    name: 'KalderaShield',
    applicationCategory: 'SecurityApplication',
    operatingSystem: 'Windows 10, Windows 11, Linux, macOS 10.13+, Android',
    softwareVersion: config.release.desktop,
    downloadUrl: 'https://apps.microsoft.com/detail/9P5HS0KS6JXH',
    license: 'https://www.apache.org/licenses/LICENSE-2.0',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };

  return { lang: loc.code, routePath: '/download/', activeNav: 'download', title: p.title, description: p.desc, breadcrumbName: loc.nav.download, jsonLd, bodyHtml };
}

function renderSss(lang) {
  const loc = LOCALES[lang] || LOCALES.en;
  const p = loc.pages.sss;
  const h = loc.home;
  const faqs = [
    { q: h.compRows[0][0], a: `${h.compRows[0][1]} — ${h.lead}` },
    { q: h.compRows[1][0], a: `${h.archLead}` },
    { q: 'Windows SmartScreen & Authenticode', a: stripHtmlTags(h.winWarn) },
    { q: loc.macos.faqQuestion, a: stripHtmlTags(loc.macos.warn) },
    { q: loc.attachments.faqQuestion, a: loc.attachments.faqAnswer },
    { q: h.compRows[9][0], a: `${h.auditPill}. ${h.transP}` },
    { q: h.compRows[3][0], a: `${h.tabPanels[1].p} ${h.tabPanels[1].pts.join(' · ')}` },
    { q: h.compRows[6][0], a: `${h.tabPanels[5].p} ${h.tabPanels[5].pts.join(' · ')}` },
    { q: h.compRows[8][0], a: `${loc.footerDesc}` },
  ];

  const faqHtml = faqs
    .map(
      (f, i) => `          <details class="faq-item"${i === 0 ? ' open' : ''}>
            <summary>${f.q}</summary>
            <div class="faq-answer">${f.a}</div>
          </details>`
    )
    .join('\n');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: loc.code,
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  const bodyHtml = `${pageHero(loc, loc.nav.sss, `FAQ · v${config.release.desktop}`, p.h1, p.lead)}
    <section class="section-band"><div class="wrap"><div class="faq-list reveal">
${faqHtml}
    </div></div></section>`;

  return { lang: loc.code, routePath: '/sss/', activeNav: 'sss', title: p.title, description: p.desc, jsonLd, bodyHtml };
}

function renderLegal(lang, kind) {
  const loc = LOCALES[lang] || LOCALES.en;
  const p = loc.pages[kind];
  const legalDoc = (LEGAL_CONTENT[loc.code] && LEGAL_CONTENT[loc.code][kind]) || LEGAL_CONTENT.en[kind];

  const routeMap = {
    privacy: '/privacy.html',
    terms: '/terms.html',
    signing: '/code-signing-policy.html',
  };

  const eyebrowText = legalDoc.updated || 'Apache-2.0 · 12 Locales';
  const bodyHtml = `${pageHero(loc, p.title.split('—')[0].trim(), eyebrowText, p.h1, p.lead)}
    <section class="section-band">
      <div class="wrap">
        <article class="legal-card reveal">
${legalDoc.html}
        </article>
      </div>
    </section>`;

  return { lang: loc.code, routePath: routeMap[kind], activeNav: '', title: p.title, description: p.desc, bodyHtml };
}

function render404() {
  return {
    lang: 'en',
    routePath: '/404.html',
    activeNav: '',
    title: '404 — Page Not Found / Sayfa Bulunamadı — KalderaShield',
    description: 'The requested page could not be found. Return to the KalderaShield homepage or download center.',
    bodyHtml: `    <section class="hero">
      <div class="hero-backdrop" aria-hidden="true"></div>
      <div class="wrap">
        <div class="cta-card">
          <span class="eyebrow">HTTP 404</span>
          <h1>Page not found · Sayfa bulunamadı</h1>
          <p class="lead">The link you followed may have moved or no longer exists.</p>
          <div class="btn-row">
            <a class="btn btn-primary btn-lg" href="/">English Home</a>
            <a class="btn btn-secondary btn-lg" href="/tr/">Türkçe Ana Sayfa</a>
            <a class="btn btn-ghost btn-lg" href="/download/">Download v${config.release.desktop}</a>
          </div>
        </div>
      </div>
    </section>`,
  };
}

module.exports = {
  renderUrun,
  renderEklenti,
  renderGuvenlik,
  renderDownload,
  renderSss,
  renderLegal,
  render404,
};
