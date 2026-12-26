/* KalderaShield v2 — Core Interactive UI (Zero CDN, Zero Inline Styles)
 * Strict CSP compatible: never mutates element.style or injects raw HTML.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  root.classList.add('js-ready');

  var prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── 1. Theme Switcher (dark -> light -> system) ─────────────────────── */
  var THEME_KEY = 'ks-v2-theme';
  var THEME_ORDER = ['dark', 'light', 'system'];
  var themeBtn = document.querySelector('[data-theme-toggle]');

  function readSavedTheme() {
    try {
      var saved = window.localStorage.getItem(THEME_KEY);
      if (THEME_ORDER.indexOf(saved) !== -1) {
        return saved;
      }
    } catch (_err) {
      /* localStorage may be disabled in strict privacy browsers */
    }
    return 'dark';
  }

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    if (!themeBtn) return;

    var labelEl = themeBtn.querySelector('[data-theme-label]');
    var nextLabel =
      theme === 'light'
        ? themeBtn.getAttribute('data-label-light') || 'Light'
        : theme === 'system'
          ? themeBtn.getAttribute('data-label-system') || 'System'
          : themeBtn.getAttribute('data-label-dark') || 'Dark';

    if (labelEl) {
      labelEl.textContent = nextLabel;
    }
    themeBtn.setAttribute('data-active-theme', theme);
  }

  var currentTheme = readSavedTheme();
  applyTheme(currentTheme);

  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var idx = THEME_ORDER.indexOf(currentTheme);
      currentTheme = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
      applyTheme(currentTheme);
      try {
        window.localStorage.setItem(THEME_KEY, currentTheme);
      } catch (_err) {
        /* ignore storage errors */
      }
    });
  }

  /* ── 2. Mobile Navigation Drawer ─────────────────────────────────────── */
  var navToggle = document.querySelector('[data-nav-toggle]');
  var siteNav = document.getElementById('site-nav');

  if (navToggle && siteNav) {
    navToggle.addEventListener('click', function () {
      var isOpen = siteNav.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    siteNav.addEventListener('click', function (ev) {
      if (ev.target && ev.target.closest('a')) {
        siteNav.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      }
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && siteNav.classList.contains('is-open')) {
        siteNav.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
        navToggle.focus();
      }
    });
  }

  /* Close 12-language dropdown on outside click or Escape */
  var langMenus = Array.prototype.slice.call(document.querySelectorAll('.lang-menu'));
  if (langMenus.length > 0) {
    document.addEventListener('click', function (ev) {
      langMenus.forEach(function (menu) {
        if (menu.hasAttribute('open') && !menu.contains(ev.target)) {
          menu.removeAttribute('open');
        }
      });
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        langMenus.forEach(function (menu) {
          menu.removeAttribute('open');
        });
      }
    });
  }

  /* ── 3. OS-Aware Primary Download CTA ────────────────────────────────── */
  var heroCta = document.getElementById('hero-primary-cta');
  if (heroCta) {
    var ua = (navigator.userAgent || '').toLowerCase();
    var osKey = 'linux';
    if (ua.indexOf('android') !== -1) {
      osKey = 'android';
    } else if (ua.indexOf('windows') !== -1) {
      osKey = 'windows';
    } else if (ua.indexOf('mac os') !== -1 || ua.indexOf('macintosh') !== -1) {
      osKey = 'macos';
    }

    var osLabel = heroCta.getAttribute('data-os-' + osKey);
    var osHref = heroCta.getAttribute('data-href-' + osKey);
    var ctaText = heroCta.querySelector('[data-cta-text]');
    if (osLabel && ctaText) {
      ctaText.textContent = osLabel;
    }
    if (osHref) {
      heroCta.setAttribute('href', osHref);
    }
  }

  /* ── 4. 6-Tab Interactive Product Showcase ───────────────────────────── */
  var tabButtons = Array.prototype.slice.call(
    document.querySelectorAll('.showcase-tab[role="tab"]')
  );
  var tabPanels = Array.prototype.slice.call(
    document.querySelectorAll('.showcase-stage[role="tabpanel"]')
  );

  function activateTab(targetBtn, moveFocus) {
    var targetId = targetBtn.getAttribute('aria-controls');
    tabButtons.forEach(function (btn) {
      var isSelected = btn === targetBtn;
      btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      btn.setAttribute('tabindex', isSelected ? '0' : '-1');
    });
    tabPanels.forEach(function (panel) {
      if (panel.id === targetId) {
        panel.removeAttribute('hidden');
      } else {
        panel.setAttribute('hidden', '');
      }
    });
    if (moveFocus) {
      targetBtn.focus();
    }
  }

  tabButtons.forEach(function (btn, index) {
    btn.addEventListener('click', function () {
      activateTab(btn, false);
    });
    btn.addEventListener('keydown', function (ev) {
      var nextIdx = null;
      if (ev.key === 'ArrowRight') nextIdx = (index + 1) % tabButtons.length;
      if (ev.key === 'ArrowLeft') nextIdx = (index - 1 + tabButtons.length) % tabButtons.length;
      if (ev.key === 'Home') nextIdx = 0;
      if (ev.key === 'End') nextIdx = tabButtons.length - 1;
      if (nextIdx !== null) {
        ev.preventDefault();
        activateTab(tabButtons[nextIdx], true);
      }
    });
  });

  /* ── 5. Scroll Reveal & Animated Metric Counters ─────────────────────── */
  var revealItems = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  var counterItems = Array.prototype.slice.call(document.querySelectorAll('[data-count]'));

  function formatNumber(val, locale) {
    try {
      return new Intl.NumberFormat(locale).format(val);
    } catch (_err) {
      return String(val);
    }
  }

  function animateCounter(el) {
    if (el.getAttribute('data-counted') === 'true') return;
    el.setAttribute('data-counted', 'true');

    var target = parseInt(el.getAttribute('data-count'), 10);
    if (isNaN(target)) return;

    var prefix = el.getAttribute('data-prefix') || '';
    var suffix = el.getAttribute('data-suffix') || '';
    var locale = root.lang === 'tr' ? 'tr-TR' : 'en-US';

    if (prefersReducedMotion || target === 0) {
      el.textContent = prefix + formatNumber(target, locale) + suffix;
      return;
    }

    var duration = 850;
    var startTime = null;

    function tick(now) {
      if (startTime === null) startTime = now;
      var progress = Math.min((now - startTime) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      var current = Math.round(eased * target);
      el.textContent = prefix + formatNumber(current, locale) + suffix;
      if (progress < 1) {
        window.requestAnimationFrame(tick);
      }
    }

    window.requestAnimationFrame(tick);
  }

  if (typeof window.IntersectionObserver === 'function' && !prefersReducedMotion) {
    var revealObserver = new window.IntersectionObserver(
      function (entries, observer) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );

    revealItems.forEach(function (el) {
      revealObserver.observe(el);
    });

    var counterObserver = new window.IntersectionObserver(
      function (entries, observer) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            animateCounter(entry.target);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.25 }
    );

    counterItems.forEach(function (el) {
      counterObserver.observe(el);
    });
  } else {
    revealItems.forEach(function (el) {
      el.classList.add('is-visible');
    });
    counterItems.forEach(animateCounter);
  }

  /* ── 6. Terminal & Verification Copy Buttons ─────────────────────────── */
  var copyButtons = Array.prototype.slice.call(
    document.querySelectorAll('[data-copy-target]')
  );

  copyButtons.forEach(function (btn) {
    var originalText = btn.textContent;
    btn.addEventListener('click', function () {
      var targetId = btn.getAttribute('data-copy-target');
      var codeEl = targetId ? document.getElementById(targetId) : null;
      if (!codeEl) return;

      var textToCopy = (codeEl.getAttribute('data-copy-raw') || codeEl.textContent || '').trim();
      var copiedLabel = btn.getAttribute('data-copied-label') || 'Copied';

      function markCopied() {
        btn.textContent = copiedLabel;
        window.setTimeout(function () {
          btn.textContent = originalText;
        }, 1800);
      }

      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(textToCopy).then(markCopied).catch(function () {});
      } else {
        var area = document.createElement('textarea');
        area.value = textToCopy;
        area.setAttribute('readonly', '');
        area.className = 'sr-only';
        document.body.appendChild(area);
        area.select();
        try {
          document.execCommand('copy');
          markCopied();
        } catch (_err) {
          /* ignore */
        }
        document.body.removeChild(area);
      }
    });
  });

  /* ── 7. Accessible Image Lightbox (Click-to-Zoom Gallery) ────────────── */
  var zoomableImgs = Array.prototype.slice.call(
    document.querySelectorAll('.zoomable-img, .device-screen img, .showcase-media img, .bento-media-wrap img, .showcase-thumb-card img')
  );

  /* Deduplicate in case an image matches multiple selectors */
  zoomableImgs = zoomableImgs.filter(function (img, idx, arr) {
    return arr.indexOf(img) === idx;
  });

  if (zoomableImgs.length > 0) {
    var isTr = root.lang === 'tr';
    var lbBackdrop = document.createElement('div');
    lbBackdrop.className = 'lightbox-backdrop';
    lbBackdrop.setAttribute('role', 'dialog');
    lbBackdrop.setAttribute('aria-modal', 'true');
    lbBackdrop.setAttribute('aria-label', isTr ? 'Büyütülmüş görsel önizleme' : 'Enlarged image preview');

    var lbDialog = document.createElement('div');
    lbDialog.className = 'lightbox-dialog';

    var lbTopbar = document.createElement('div');
    lbTopbar.className = 'lightbox-topbar';

    var lbCaption = document.createElement('span');
    lbCaption.className = 'lightbox-caption';

    var lbActions = document.createElement('div');
    lbActions.className = 'lightbox-actions';

    var lbCounter = document.createElement('span');
    lbCounter.className = 'lightbox-counter';

    var lbPrev = document.createElement('button');
    lbPrev.type = 'button';
    lbPrev.className = 'lightbox-btn';
    lbPrev.setAttribute('aria-label', isTr ? 'Önceki görsel' : 'Previous image');
    lbPrev.textContent = '←';

    var lbNext = document.createElement('button');
    lbNext.type = 'button';
    lbNext.className = 'lightbox-btn';
    lbNext.setAttribute('aria-label', isTr ? 'Sonraki görsel' : 'Next image');
    lbNext.textContent = '→';

    var lbClose = document.createElement('button');
    lbClose.type = 'button';
    lbClose.className = 'lightbox-btn';
    lbClose.setAttribute('aria-label', isTr ? 'Kapat' : 'Close');
    lbClose.textContent = isTr ? 'Kapat ×' : 'Close ×';

    lbActions.appendChild(lbCounter);
    lbActions.appendChild(lbPrev);
    lbActions.appendChild(lbNext);
    lbActions.appendChild(lbClose);
    lbTopbar.appendChild(lbCaption);
    lbTopbar.appendChild(lbActions);

    var lbStage = document.createElement('div');
    lbStage.className = 'lightbox-stage';

    var lbImg = document.createElement('img');
    lbImg.className = 'lightbox-img';
    lbImg.alt = '';
    lbStage.appendChild(lbImg);

    lbDialog.appendChild(lbTopbar);
    lbDialog.appendChild(lbStage);
    lbBackdrop.appendChild(lbDialog);
    document.body.appendChild(lbBackdrop);

    var currentIndex = 0;
    var triggerEl = null;

    function renderLightbox(index) {
      currentIndex = (index + zoomableImgs.length) % zoomableImgs.length;
      var target = zoomableImgs[currentIndex];
      var src = target.getAttribute('data-full-src') || target.getAttribute('src') || '';
      var alt = target.getAttribute('alt') || '';
      lbImg.setAttribute('src', src);
      lbImg.setAttribute('alt', alt);
      lbCaption.textContent = alt;
      lbCounter.textContent = (currentIndex + 1) + ' / ' + zoomableImgs.length;
    }

    /* Modal means modal to the keyboard too. The backdrop claims role="dialog"
     * and aria-modal, so the page behind it is removed from the accessibility
     * tree with `inert` while it is open, and Tab stays inside the dialog. The
     * previous version restored focus on close but let Tab walk out of the
     * dialog into the page underneath it. */
    var pageRegions = Array.prototype.slice.call(document.body.children).filter(function (el) {
      return el !== lbBackdrop;
    });

    function dialogFocusables() {
      return Array.prototype.slice.call(
        lbDialog.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
      );
    }

    function setPageInert(on) {
      pageRegions.forEach(function (el) {
        if (on) el.setAttribute('inert', '');
        else el.removeAttribute('inert');
      });
    }

    function onLightboxKeydown(ev) {
      if (!lbBackdrop.classList.contains('is-open')) return;
      if (ev.key === 'Escape') {
        closeLightbox();
        return;
      }
      if (ev.key === 'ArrowLeft') {
        renderLightbox(currentIndex - 1);
        return;
      }
      if (ev.key === 'ArrowRight') {
        renderLightbox(currentIndex + 1);
        return;
      }
      if (ev.key !== 'Tab') return;

      var items = dialogFocusables();
      if (items.length === 0) {
        ev.preventDefault();
        return;
      }
      var first = items[0];
      var last = items[items.length - 1];
      if (ev.shiftKey && document.activeElement === first) {
        ev.preventDefault();
        last.focus();
      } else if (!ev.shiftKey && document.activeElement === last) {
        ev.preventDefault();
        first.focus();
      }
    }

    function openLightbox(index, opener) {
      triggerEl = opener || null;
      renderLightbox(index);
      lbBackdrop.classList.add('is-open');
      document.body.classList.add('lightbox-open');
      setPageInert(true);
      lbClose.focus();
    }

    function closeLightbox() {
      if (!lbBackdrop.classList.contains('is-open')) return;
      lbBackdrop.classList.remove('is-open');
      document.body.classList.remove('lightbox-open');
      // Un-inert before restoring focus; a focused element inside an inert
      // subtree cannot take focus.
      setPageInert(false);
      if (triggerEl && typeof triggerEl.focus === 'function') {
        triggerEl.focus();
      }
    }

    zoomableImgs.forEach(function (img, idx) {
      img.classList.add('zoomable-img');
      img.setAttribute('tabindex', '0');
      img.setAttribute('role', 'button');
      if (!img.getAttribute('title')) {
        img.setAttribute('title', isTr ? 'Büyütmek için tıklayın' : 'Click to enlarge');
      }
      img.addEventListener('click', function () {
        openLightbox(idx, img);
      });
      img.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          openLightbox(idx, img);
        }
      });
    });

    lbPrev.addEventListener('click', function () {
      renderLightbox(currentIndex - 1);
    });
    lbNext.addEventListener('click', function () {
      renderLightbox(currentIndex + 1);
    });
    lbClose.addEventListener('click', closeLightbox);

    lbBackdrop.addEventListener('click', function (ev) {
      if (ev.target === lbBackdrop || ev.target === lbStage) {
        closeLightbox();
      }
    });

    document.addEventListener('keydown', onLightboxKeydown);
  }

  /* ── 8. Interactive 3D Encrypted File Vault Preview ─────────────────── */
  var fileVaults = Array.prototype.slice.call(
    document.querySelectorAll('[data-file-vault]')
  );

  fileVaults.forEach(function (vault) {
    var buttons = Array.prototype.slice.call(
      vault.querySelectorAll('[data-fv-select]')
    );
    var panels = Array.prototype.slice.call(
      vault.querySelectorAll('.fv-inspector[role="tabpanel"]')
    );

    function selectFile(targetBtn, moveFocus) {
      var fileId = targetBtn.getAttribute('data-fv-select');
      var panelId = targetBtn.getAttribute('aria-controls');
      if (fileId) {
        vault.setAttribute('data-active-file', fileId);
      }
      buttons.forEach(function (btn) {
        var active = btn === targetBtn;
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
        btn.setAttribute('tabindex', active ? '0' : '-1');
      });
      panels.forEach(function (panel) {
        if (panel.id === panelId) {
          panel.removeAttribute('hidden');
        } else {
          panel.setAttribute('hidden', '');
        }
      });
      if (moveFocus) {
        targetBtn.focus();
      }
    }

    buttons.forEach(function (btn, index) {
      btn.addEventListener('click', function () {
        selectFile(btn, false);
      });
      btn.addEventListener('keydown', function (ev) {
        var nextIdx = null;
        if (ev.key === 'ArrowRight') nextIdx = (index + 1) % buttons.length;
        if (ev.key === 'ArrowLeft') nextIdx = (index - 1 + buttons.length) % buttons.length;
        if (ev.key === 'Home') nextIdx = 0;
        if (ev.key === 'End') nextIdx = buttons.length - 1;
        if (nextIdx !== null) {
          ev.preventDefault();
          selectFile(buttons[nextIdx], true);
        }
      });
    });
  });
})();
