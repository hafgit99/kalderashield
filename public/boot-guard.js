/*
 * Strict ES5 boot watchdog for legacy WebView / browser engines.
 *
 * Intentionally avoids const, let, arrow functions, optional chaining,
 * nullish coalescing, template literals, innerHTML, and inline style
 * attributes so it parses cleanly even in Android WebView 66 while staying
 * 100% compliant with the strict CSP (no unsafe-inline).
 */
(function () {
  var BOOT_TIMEOUT_MS = 20000;
  var MAX_DETAIL_LEN = 180;
  var shown = false;
  var cancelled = false;
  var timerId = null;

  function isTurkishLocale() {
    var lang = '';
    try {
      lang = (navigator.language || navigator.userLanguage || '').toLowerCase();
    } catch (_err) {
      lang = '';
    }
    return lang.indexOf('tr') === 0;
  }

  function truncateDetail(text) {
    var raw = String(text || '').replace(/\s+/g, ' ').trim();
    if (!raw) return '';
    if (raw.length > MAX_DETAIL_LEN) {
      return raw.slice(0, MAX_DETAIL_LEN - 3) + '...';
    }
    return raw;
  }

  function onWindowError(event) {
    if (cancelled || window.__KALDERASHIELD_BOOTED__) return;
    var msg = '';
    if (event) {
      if (event.message) {
        msg = String(event.message);
      } else if (event.error && event.error.message) {
        msg = String(event.error.message);
      } else if (event.target && event.target.src) {
        msg = 'Failed to load: ' + String(event.target.src);
      }
    }
    showBootError(msg || 'Script initialization error.');
  }

  function onUnhandledRejection(event) {
    if (cancelled || window.__KALDERASHIELD_BOOTED__) return;
    var reason = event && event.reason ? event.reason : '';
    var msg = '';
    if (reason && reason.message) {
      msg = String(reason.message);
    } else if (reason) {
      msg = String(reason);
    }
    showBootError(msg || 'Unhandled initialization error.');
  }

  function cancel() {
    if (cancelled) return;
    cancelled = true;
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    try {
      window.removeEventListener('error', onWindowError, true);
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
    } catch (_err) {
      // Older WebView fallback: ignore listener cleanup errors.
    }
  }

  function showBootError(detail) {
    if (shown || cancelled || window.__KALDERASHIELD_BOOTED__) return;
    shown = true;
    cancel();

    var splash = document.getElementById('kalderashield-splash');
    if (!splash) return;

    if (splash.className.indexOf('splash-failed') === -1) {
      splash.className = splash.className + ' splash-failed';
    }

    var isTr = isTurkishLocale();
    var card = document.createElement('div');
    card.className = 'splash-error-card';
    card.setAttribute('role', 'alert');

    var heading = document.createElement('h1');
    heading.className = 'splash-error-title';
    heading.textContent = isTr
      ? 'KalderaShield başlatılamadı'
      : 'KalderaShield could not start';
    card.appendChild(heading);

    var body = document.createElement('p');
    body.className = 'splash-error-body';
    body.textContent = isTr
      ? 'Bu cihazdaki WebView veya tarayıcı motoru çok eski ya da bir başlangıç hatası oluştu (Chromium / WebView 111+ gereklidir). Kasa verileriniz güvendedir ve değiştirilmedi.'
      : 'The WebView or browser engine on this device may be outdated, or an initialization error occurred (Chromium / WebView 111+ is required). Your vault data remains untouched.';
    card.appendChild(body);

    var cleanDetail = truncateDetail(detail);
    if (cleanDetail) {
      var detailEl = document.createElement('p');
      detailEl.className = 'splash-error-detail';
      detailEl.textContent = cleanDetail;
      card.appendChild(detailEl);
    }

    var reloadBtn = document.createElement('button');
    reloadBtn.type = 'button';
    reloadBtn.className = 'splash-error-btn';
    reloadBtn.textContent = isTr ? 'Yeniden Dene' : 'Reload';
    reloadBtn.addEventListener('click', function () {
      window.location.reload();
    });
    card.appendChild(reloadBtn);

    splash.appendChild(card);
  }

  window.__KALDERASHIELD_CANCEL_BOOT_GUARD__ = cancel;

  try {
    window.addEventListener('error', onWindowError, true);
    window.addEventListener('unhandledrejection', onUnhandledRejection);
  } catch (_err) {
    // Ignore unsupported event APIs; timeout still protects the splash.
  }

  timerId = window.setTimeout(function () {
    showBootError('Boot timeout (WebView/JS engine did not initialize).');
  }, BOOT_TIMEOUT_MS);
})();
