'use strict';

/**
 * KalderaShield v2 — Shared 3D Interactive Encrypted File Vault Section
 * Pure CSS 3D (perspective + preserve-3d + translateZ) + zero inline styles.
 * Used on both the homepage (/#encrypted-files) and product page (/urun/#encrypted-files).
 */

const { localePath } = require('../i18n/locales.cjs');

const FILE_ICONS = {
  pdf: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>',
  img: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="M21 2l-9.6 9.6M15.5 7.5l3 3"/>',
  txt: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/><line x1="8" y1="9" x2="10" y2="9"/>',
  zip: '<path d="M21 8v13H3V8"/><path d="M1 3h22v5H1z"/><path d="M10 12h4"/>',
};

function renderAttachmentsSection(loc, { idPrefix = 'home', sectionClass = 'section-band' } = {}) {
  const a = loc.attachments;
  const dlHref = localePath(loc.code, '/download/');
  const secHref = localePath(loc.code, '/guvenlik/');
  const classAttr = sectionClass ? ` class="${sectionClass}"` : '';

  const chipsHtml = a.files
    .map(
      (f) => `                <div class="fv-chip fv-chip-${f.id}" aria-hidden="true">
                  <span class="fv-chip-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">${FILE_ICONS[f.id]}</svg></span>
                  <span class="fv-chip-ext">${f.ext}</span>
                  <span class="fv-chip-size mono">${f.size}</span>
                </div>`
    )
    .join('\n');

  const tabsHtml = a.files
    .map(
      (f, i) => `              <button
                type="button"
                class="fv-pill fv-pill-${f.id}"
                role="tab"
                id="${idPrefix}-fv-tab-${f.id}"
                data-fv-select="${f.id}"
                aria-selected="${i === 0 ? 'true' : 'false'}"
                aria-controls="${idPrefix}-fv-panel-${f.id}"
                tabindex="${i === 0 ? '0' : '-1'}">
                <span class="fv-pill-ext">${f.ext}</span>
                <span class="fv-pill-size mono">${f.size}</span>
              </button>`
    )
    .join('\n');

  const panelsHtml = a.files
    .map(
      (f, i) => `            <div
              class="fv-inspector"
              role="tabpanel"
              id="${idPrefix}-fv-panel-${f.id}"
              aria-labelledby="${idPrefix}-fv-tab-${f.id}"${i === 0 ? '' : ' hidden'}>
              <div class="fv-inspector-head">
                <div>
                  <span class="fv-file-badge fv-badge-${f.id}">${f.ext}</span>
                  <strong class="fv-file-name mono">${f.name}</strong>
                </div>
                <span class="fv-file-size mono">${f.size}</span>
              </div>
              <p class="fv-usecase muted">${f.useCase}</p>
              <div class="fv-quota">
                <div class="fv-quota-head">
                  <span>${a.metaLabels.quota}</span>
                  <span class="mono">${f.size} / 250 MB (${f.pct})</span>
                </div>
                <div class="fv-bar-track" aria-hidden="true">
                  <span class="fv-bar-fill ${f.quotaClass} fv-fill-${f.id}"></span>
                </div>
              </div>
              <dl class="fv-kv-grid">
                <div><dt>${a.metaLabels.key}</dt><dd class="mono">HKDF-SHA256(vaultKey, "${f.aadId}")</dd></div>
                <div><dt>${a.metaLabels.cipher}</dt><dd class="mono">AES-256-GCM · 96-bit CSPRNG IV</dd></div>
                <div><dt>${a.metaLabels.binding}</dt><dd class="mono">kalderashield-attachment-aad-v1|id=${f.aadId}</dd></div>
                <div><dt>${a.metaLabels.cloud}</dt><dd class="mono fv-cloud-zero">0 B/s · Local Only</dd></div>
              </dl>
            </div>`
    )
    .join('\n');

  const pointsHtml = a.points
    .map(
      (pt) => `              <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>
                <span>${pt}</span>
              </li>`
    )
    .join('\n');

  return `    <section${classAttr} id="encrypted-files">
      <div class="wrap">
        <div class="section-head reveal">
          <span class="eyebrow">${a.eyebrow}</span>
          <h2>${a.h2}</h2>
          <p class="lead">${a.lead}</p>
        </div>

        <div class="filevault-shell reveal" data-file-vault data-active-file="pdf">
          <div class="fv-left">
            <div class="fv-stage" role="img" aria-label="${a.stageLabel}">
              <div class="fv-stage-hud" aria-hidden="true">
                <span class="fv-hud-pill"><span class="live-dot"></span><span>${a.cloudLabel}: <strong class="mono">0 B/s</strong></span></span>
                <span class="fv-hud-pill fv-hud-limit">${a.limitLabel}: <strong class="mono">250 MB</strong></span>
              </div>

              <div class="fv-scene">
                <div class="fv-layer-cards">
${chipsHtml}
                </div>

                <div class="fv-layer-prism" aria-hidden="true">
                  <div class="fv-prism-ring">
                    <span class="fv-prism-label mono">HKDF-SHA256</span>
                    <span class="fv-prism-sub mono">AES-256-GCM · AAD v1</span>
                  </div>
                  <div class="fv-beam"></div>
                </div>

                <div class="fv-layer-core" aria-hidden="true">
                  <div class="fv-core-lock">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  </div>
                  <span class="fv-core-title">${a.vaultCoreLabel}</span>
                  <span class="fv-core-sub mono">${a.vaultCoreSub}</span>
                </div>
              </div>
            </div>

            <div class="fv-selector-wrap">
              <span class="fv-selector-label">${a.selectorLabel}</span>
              <div class="fv-selector" role="tablist" aria-label="${a.selectorLabel}">
${tabsHtml}
              </div>
            </div>
          </div>

          <div class="fv-right">
${panelsHtml}

            <ul class="showcase-points">
${pointsHtml}
            </ul>

            <div class="btn-row">
              <a class="btn btn-primary btn-sm" href="${dlHref}">${a.ctaPrimary}</a>
              <a class="btn btn-secondary btn-sm" href="${secHref}">${a.ctaSecondary}</a>
            </div>
          </div>
        </div>
      </div>
    </section>`;
}

module.exports = { renderAttachmentsSection };
