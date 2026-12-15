import {
  translate,
  getPreferredLanguage,
  savePreferredLanguage,
  syncExtensionLanguageFromStorage,
  ExtensionLanguage,
} from './i18n';
import { extractRegistrableDomain, extractRegistrableDomainFromUrl, isSuspiciousIdnHostname } from './psl-utils';
import { normalizeTotpCode } from './totpAutofill';

// Interfaces for response credentials
interface CredentialItem {
  id: string;
  title: string;
  username: string;
  password?: string;
  url: string;
  additionalUrls?: string[];
  category: string;
  favorite?: boolean;
  hasTotp?: boolean;
  cardExpiry?: string;
}

let activeLanguage = getPreferredLanguage();
let activeUrl = '';

// DOM elements
const lockedScreen = document.getElementById('lockedScreen') as HTMLElement;
const credentialList = document.getElementById('credentialList') as HTMLDivElement;
const searchWrapper = document.getElementById('searchWrapper') as HTMLDivElement;
const searchInput = document.getElementById('searchInput') as HTMLInputElement;
const searchClearBtn = document.getElementById('searchClearBtn') as HTMLButtonElement | null;
const phishingBanner = document.getElementById('phishingBanner') as HTMLDivElement;
const phishingText = document.getElementById('phishingText') as HTMLSpanElement;
const langSelect = document.getElementById('langSelect') as HTMLSelectElement;
const paletteToggle = document.getElementById('paletteToggle') as HTMLButtonElement | null;
const themeToggle = document.getElementById('themeToggle') as HTMLButtonElement;
const toast = document.getElementById('toast') as HTMLDivElement;
const toastMessage = document.getElementById('toastMessage') as HTMLSpanElement | null;
const focusAppBtn = document.getElementById('focusAppBtn') as HTMLButtonElement;
const focusAppBtnText = document.getElementById('focusAppBtnText') as HTMLSpanElement | null;
const autoSubmitBtn = document.getElementById('autoSubmitBtn') as HTMLButtonElement;
const autoSubmitText = document.getElementById('autoSubmitText') as HTMLSpanElement;
const passkeyToggleBtn = document.getElementById('passkeyToggleBtn') as HTMLButtonElement | null;
const vaultStatus = document.getElementById('vaultStatus') as HTMLDivElement | null;
const activeSiteHost = document.getElementById('activeSiteHost') as HTMLSpanElement | null;

type SvgIconName =
  | 'user'
  | 'key'
  | 'credit-card'
  | 'star'
  | 'search'
  | 'shield-alert'
  | 'alert-triangle'
  | 'unlock';

const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvgIcon(name: SvgIconName, className?: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.9');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.setAttribute('class', className);

  const add = (tag: string, attrs: Record<string, string>) => {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    svg.appendChild(el);
  };

  switch (name) {
    case 'user':
      add('path', { d: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2' });
      add('circle', { cx: '12', cy: '7', r: '4' });
      break;
    case 'key':
      add('path', { d: 'm15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4' });
      add('path', { d: 'm21 2-9.6 9.6' });
      add('circle', { cx: '7.5', cy: '15.5', r: '5.5' });
      break;
    case 'credit-card':
      add('rect', { width: '20', height: '14', x: '2', y: '5', rx: '2' });
      add('line', { x1: '2', x2: '22', y1: '10', y2: '10' });
      break;
    case 'star':
      add('polygon', {
        points: '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2',
        fill: 'currentColor',
      });
      break;
    case 'search':
      add('circle', { cx: '11', cy: '11', r: '8' });
      add('path', { d: 'm21 21-4.3-4.3' });
      break;
    case 'shield-alert':
      add('path', { d: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z' });
      add('path', { d: 'M12 8v4' });
      add('path', { d: 'M12 16h.01' });
      break;
    case 'alert-triangle':
      add('path', { d: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z' });
      add('path', { d: 'M12 9v4' });
      add('path', { d: 'M12 17h.01' });
      break;
    case 'unlock':
      add('rect', { width: '18', height: '11', x: '3', y: '11', rx: '2', ry: '2' });
      add('path', { d: 'M7 11V7a5 5 0 0 1 9.9-1' });
      break;
  }

  return svg;
}

function setVisible(el: HTMLElement | null, visible: boolean): void {
  if (!el) return;
  el.classList.toggle('is-hidden', !visible);
}

function formatHostDisplay(url: string): string {
  if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
    return 'Local Vault';
  }
  try {
    return new URL(url).hostname.replace(/^www\./i, '') || 'Local Vault';
  } catch {
    return 'Local Vault';
  }
}

function getAvatarLabel(item: CredentialItem): string {
  const source = (item.title || item.username || '?').trim();
  return source ? source[0]!.toUpperCase() : '?';
}

function getAvatarTone(item: CredentialItem): string {
  const key = (item.title || item.url || item.id || '').toLowerCase();
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return String(hash % 4);
}

// Helper to update auto-submit button visual state
function updateAutoSubmitState(isEnabled: boolean) {
  if (autoSubmitBtn) {
    autoSubmitBtn.classList.toggle('active', isEnabled);
    autoSubmitBtn.setAttribute('aria-pressed', String(isEnabled));
  }
}

function updatePasskeyProviderState(isEnabled: boolean) {
  if (passkeyToggleBtn) {
    passkeyToggleBtn.classList.toggle('active', isEnabled);
    passkeyToggleBtn.setAttribute('aria-pressed', String(isEnabled));
  }
}

// Load auto-submit & passkey provider settings
chrome.storage.local.get(['autoSubmit', 'passkeyProviderEnabled'], (res) => {
  updateAutoSubmitState(res.autoSubmit === true);
  updatePasskeyProviderState(res.passkeyProviderEnabled !== false);
});

if (passkeyToggleBtn) {
  passkeyToggleBtn.addEventListener('click', () => {
    chrome.storage.local.get(['passkeyProviderEnabled'], (res) => {
      const nextState = res.passkeyProviderEnabled === false;
      chrome.storage.local.set({ passkeyProviderEnabled: nextState }, () => {
        updatePasskeyProviderState(nextState);
      });
    });
  });
}

if (autoSubmitBtn) {
  autoSubmitBtn.addEventListener('click', () => {
    chrome.storage.local.get(['autoSubmit'], (res) => {
      const nextState = !(res.autoSubmit === true);
      chrome.storage.local.set({ autoSubmit: nextState }, () => {
        updateAutoSubmitState(nextState);
      });
    });
  });
}

// Text Elements for translation
const lockedTitle = document.getElementById('lockedTitle') as HTMLHeadingElement;
const lockedDesc = document.getElementById('lockedDesc') as HTMLParagraphElement;

// Initialize language dropdown and mirror preference to chrome.storage.local
// so content scripts on web pages share the exact selected language.
langSelect.value = activeLanguage;
syncExtensionLanguageFromStorage(
  (storedLang) => {
    if (storedLang !== activeLanguage) {
      activeLanguage = storedLang;
      langSelect.value = activeLanguage;
      applyTranslations();
      refreshUI();
    }
  },
  { seedIfMissing: activeLanguage },
);
langSelect.addEventListener('change', (e) => {
  activeLanguage = (e.target as HTMLSelectElement).value as ExtensionLanguage;
  savePreferredLanguage(activeLanguage);
  applyTranslations();
  refreshUI();
});

// Bind click handler for focusAppBtn
focusAppBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ action: 'focus_window' });
});

// Initialize theme (dark/light) & palette (Caldera Forge default / Obsidian Emerald)
const storedTheme = localStorage.getItem('KalderaShield-extension-theme');
let currentTheme: 'dark' | 'light' = storedTheme === 'light' ? 'light' : 'dark';
const storedPalette = localStorage.getItem('KalderaShield-extension-palette');
let currentPalette: 'caldera' | 'emerald' = storedPalette === 'emerald' ? 'emerald' : 'caldera';

function applyAppearanceClasses() {
  document.body.classList.remove('dark', 'light', 'palette-caldera', 'palette-emerald');
  document.body.classList.add(currentTheme, `palette-${currentPalette}`);
  themeToggle.setAttribute('aria-pressed', String(currentTheme === 'light'));
  if (paletteToggle) {
    paletteToggle.setAttribute('aria-pressed', String(currentPalette === 'emerald'));
    paletteToggle.title = currentPalette === 'caldera'
      ? 'Caldera Forge → Obsidian Emerald'
      : 'Obsidian Emerald → Caldera Forge';
  }
}

applyAppearanceClasses();

themeToggle.addEventListener('click', () => {
  currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('KalderaShield-extension-theme', currentTheme);
  applyAppearanceClasses();
});

if (paletteToggle) {
  paletteToggle.addEventListener('click', () => {
    currentPalette = currentPalette === 'caldera' ? 'emerald' : 'caldera';
    localStorage.setItem('KalderaShield-extension-palette', currentPalette);
    try {
      chrome.storage?.local?.set({ extensionPalette: currentPalette });
    } catch {
      // Ignore outside extension context
    }
    applyAppearanceClasses();
  });
}

// Toast Helper
let toastTimer: ReturnType<typeof setTimeout> | null = null;
function showToast(message: string) {
  if (toastMessage) {
    toastMessage.textContent = message;
  } else {
    toast.textContent = message;
  }
  toast.classList.add('show');
  if (toastTimer) {
    clearTimeout(toastTimer);
  }
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2000);
}

// Clipboard copy helper with 30s auto-clear matching desktop policy
let extensionClipboardTimer: ReturnType<typeof setTimeout> | null = null;

export function copyToClipboardSecurely(text: string, isSensitive = true) {
  navigator.clipboard.writeText(text).then(() => {
    showToast(translate('copied.feedback', activeLanguage));

    if (isSensitive && text) {
      // Delegate 30s clipboard clear to background service worker + native host
      // so closing the popup immediately after copying still clears the OS clipboard.
      try {
        chrome.runtime.sendMessage({ action: 'schedule_clipboard_clear', text, delayMs: 30000 });
      } catch {
        // Fallback to in-popup timer below
      }
      if (extensionClipboardTimer) {
        clearTimeout(extensionClipboardTimer);
      }
      extensionClipboardTimer = setTimeout(() => {
        navigator.clipboard.readText().then((current) => {
          if (current === text) {
            navigator.clipboard.writeText('').catch(() => {});
          }
        }).catch(() => {
          // L-8 / Security fix D1: Do NOT wipe clipboard blindly if reading fails (preserves user's other data)
        });
      }, 30000); // 30s auto-clear policy
    }
  }).catch(() => {});
}

// Translate page static elements
function applyTranslations() {
  document.documentElement.dir = activeLanguage === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = activeLanguage;
  lockedTitle.textContent = translate('locked.title', activeLanguage);
  lockedDesc.textContent = translate('locked.description', activeLanguage);
  if (focusAppBtnText) {
    focusAppBtnText.textContent = translate('btn.openApp', activeLanguage);
  } else {
    focusAppBtn.textContent = translate('btn.openApp', activeLanguage);
  }
  searchInput.placeholder = translate('search.placeholder', activeLanguage);
  if (phishingText) {
    phishingText.textContent = translate('phishing.warning', activeLanguage);
  }
  if (autoSubmitText) {
    autoSubmitText.textContent = translate('settings.autoSubmitCompact', activeLanguage);
  }
  if (autoSubmitBtn) {
    autoSubmitBtn.title = translate('settings.autoSubmitTooltip', activeLanguage) || translate('settings.autoSubmit', activeLanguage);
  }
}

// ─── Advanced Phishing Detection Engine ───────────────────────────────────────

// Unicode confusable character map: characters that visually resemble Latin letters
const CONFUSABLE_MAP: Record<string, string> = {
  '\u0430': 'a', '\u0435': 'e', '\u043e': 'o', '\u0440': 'p', '\u0441': 'c',
  '\u0443': 'y', '\u0445': 'x', '\u0456': 'i', '\u0458': 'j', '\u04bb': 'h',
  '\u0455': 's', '\u0491': 'g', '\u04c0': 'l', '\u0501': 'd', '\u051b': 'q',
  '\u0261': 'g', '\u026a': 'i', '\u0280': 'r', '\u1d00': 'a', '\u1d04': 'c',
  '\u1d05': 'd', '\u1d07': 'e', '\u1d0b': 'k', '\u1d0d': 'm', '\u1d0f': 'o',
  '\u1d18': 'p', '\u1d1b': 't', '\u1d1c': 'u', '\u1d20': 'v', '\u1d21': 'w',
  '\u1d22': 'z', '\u0251': 'a', '\u025b': 'e', '\u0254': 'o',
  '\u2160': 'i', '\u2170': 'i', '\u217a': 'x', '\u2169': 'x',
  '\uff41': 'a', '\uff42': 'b', '\uff43': 'c', '\uff44': 'd', '\uff45': 'e',
  '\uff46': 'f', '\uff47': 'g', '\uff48': 'h', '\uff49': 'i', '\uff4a': 'j',
  '\uff4b': 'k', '\uff4c': 'l', '\uff4d': 'm', '\uff4e': 'n', '\uff4f': 'o',
  '\uff50': 'p', '\uff51': 'q', '\uff52': 'r', '\uff53': 's', '\uff54': 't',
  '\uff55': 'u', '\uff56': 'v', '\uff57': 'w', '\uff58': 'x', '\uff59': 'y',
  '\uff5a': 'z',
  '0': 'o', '1': 'l', '!': 'i',
};

// Latin look-alike substitutions for typo-squatting detection
const TYPOSQUAT_SUBS: Record<string, string[]> = {
  'a': ['4', '@', '\u00e0', '\u00e1', '\u00e2', '\u00e3', '\u00e4'],
  'e': ['3', '\u00e8', '\u00e9', '\u00ea', '\u00eb'],
  'i': ['1', '!', 'l', '|', '\u00ec', '\u00ed', '\u00ee', '\u00ef'],
  'l': ['1', '!', 'i', '|'],
  'o': ['0', '\u00f2', '\u00f3', '\u00f4', '\u00f5', '\u00f6'],
  's': ['5', '$', '\u015f'],
  't': ['7', '+'],
  'g': ['9', 'q'],
  'b': ['8', 'd'],
  'n': ['m'],
  'm': ['n', 'rn'],
};

type PhishingThreatType = 'homograph' | 'confusable' | 'typosquat' | null;

interface PhishingResult {
  isSuspicious: boolean;
  threatType: PhishingThreatType;
  matchedDomain?: string;
  details?: string;
}

// extractRegistrableDomain is now imported from './psl-utils' (PSL-based, security fix Y1/Y2)

function normalizeConfusables(text: string): string {
  return [...text].map(ch => CONFUSABLE_MAP[ch] || ch).join('');
}

function hasConfusableChars(hostname: string): boolean {
  for (const ch of hostname) {
    if (CONFUSABLE_MAP[ch] !== undefined) return true;
  }
  return false;
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i]![0] = i;
  for (let j = 0; j <= n; j++) dp[0]![j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(dp[i - 1]![j]! + 1, dp[i]![j - 1]! + 1, dp[i - 1]![j - 1]! + cost);
      // Transposition (Damerau)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i]![j] = Math.min(dp[i]![j]!, dp[i - 2]![j - 2]! + cost);
      }
    }
  }
  return dp[m]![n]!;
}

function checkPhishing(url: string, trustedDomains: string[] = []): PhishingResult {
  const result: PhishingResult = { isSuspicious: false, threatType: null };
  if (!url) return result;

  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.toLowerCase();

    // 1. IDN Punycode homograph detection (R-2)
    if (isSuspiciousIdnHostname(hostname)) {
      result.isSuspicious = true;
      result.threatType = 'homograph';
      result.details = hostname;
      return result;
    }

    // 2. Non-ASCII / Unicode confusable detection
    const asciiRegex = /^[\x00-\x7F]*$/;
    if (!asciiRegex.test(hostname)) {
      result.isSuspicious = true;
      result.threatType = hasConfusableChars(hostname) ? 'confusable' : 'homograph';
      result.details = hostname;
      return result;
    }

    // 3. Confusable character substitution in ASCII domain
    //    (e.g. paypa1.com where 1 looks like l)
    const activeDomain = extractRegistrableDomain(hostname);
    if (hasConfusableChars(activeDomain)) {
      const normalized = normalizeConfusables(activeDomain);
      for (const trusted of trustedDomains) {
        if (normalized === trusted && activeDomain !== trusted) {
          result.isSuspicious = true;
          result.threatType = 'confusable';
          result.matchedDomain = trusted;
          result.details = activeDomain;
          return result;
        }
      }
    }

    // 4. Typo-squatting: Levenshtein distance against vault domains
    if (trustedDomains.length > 0) {
      for (const trusted of trustedDomains) {
        if (activeDomain === trusted) continue; // exact match, safe

        const dist = levenshteinDistance(activeDomain, trusted);
        const maxLen = Math.max(activeDomain.length, trusted.length);
        const similarity = 1 - dist / maxLen;

        // Flag if similarity >= 85% but not identical
        if (similarity >= 0.85 && dist > 0 && dist <= 3) {
          result.isSuspicious = true;
          result.threatType = 'typosquat';
          result.matchedDomain = trusted;
          result.details = activeDomain;
          return result;
        }

        // Also check with confusable normalization
        const normalizedActive = normalizeConfusables(activeDomain);
        const normalizedTrusted = normalizeConfusables(trusted);
        if (normalizedActive === normalizedTrusted && activeDomain !== trusted) {
          result.isSuspicious = true;
          result.threatType = 'confusable';
          result.matchedDomain = trusted;
          result.details = activeDomain;
          return result;
        }
      }
    }

    return result;
  } catch {
    return result;
  }
}

let allCredentials: CredentialItem[] = [];
let suggestedCredentials: CredentialItem[] = [];
let favoriteCredentials: CredentialItem[] = [];

// Fetch and render credentials
async function refreshUI() {
  applyTranslations();

  // Query active tab URL
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const activeTab = tabs[0];
    activeUrl = activeTab && activeTab.url ? activeTab.url : '';
    if (activeSiteHost) {
      activeSiteHost.textContent = formatHostDisplay(activeUrl);
    }

    // Query all credentials first so we can use domains for typo-squatting detection
    chrome.runtime.sendMessage(
      { action: 'list_credentials' },
      (response) => {
        if (!response || response.locked || response.error) {
          // Still check basic phishing even when locked
          const basicResult = checkPhishing(activeUrl);
          renderPhishingBanner(basicResult);

          if (vaultStatus) vaultStatus.dataset.state = 'locked';
          setVisible(lockedScreen, true);
          setVisible(credentialList, false);
          setVisible(searchWrapper, false);
          allCredentials = [];
          suggestedCredentials = [];
          favoriteCredentials = [];
          return;
        }

        if (vaultStatus) vaultStatus.dataset.state = 'unlocked';
        setVisible(lockedScreen, false);
        setVisible(credentialList, true);
        setVisible(searchWrapper, true);

        allCredentials = response.credentials || [];

        // Extract trusted domains from vault for typo-squatting comparison
        const trustedDomains: string[] = [];
        allCredentials.forEach(item => {
          if (item.url) {
            try {
              let cleanUrl = item.url.trim().toLowerCase();
              if (!/^https?:\/\//i.test(cleanUrl)) cleanUrl = 'https://' + cleanUrl;
              const parsed = new URL(cleanUrl);
              const domain = extractRegistrableDomain(parsed.hostname);
              if (domain && !trustedDomains.includes(domain)) {
                trustedDomains.push(domain);
              }
            } catch { /* skip unparseable URLs */ }
          }
        });

        // Run advanced phishing check with vault domains
        const phishingResult = checkPhishing(activeUrl, trustedDomains);
        renderPhishingBanner(phishingResult);

        // Filter suggested credentials based on active URL domain (only HTTP/HTTPS)
        if (activeUrl && (activeUrl.startsWith('http://') || activeUrl.startsWith('https://'))) {
          try {
            const parsedActive = new URL(activeUrl);
            const activeHost = parsedActive.hostname.toLowerCase().replace(/^www\./, '');

            if (activeHost) {
              suggestedCredentials = allCredentials.filter(item => {
                if (!item.url) return false;
                
                let itemHost = '';
                try {
                  let itemUrl = item.url.trim().toLowerCase();
                  if (!/^https?:\/\//i.test(itemUrl)) {
                    itemUrl = 'https://' + itemUrl;
                  }
                  const parsedItem = new URL(itemUrl);
                  itemHost = parsedItem.hostname.toLowerCase().replace(/^www\./, '');
                } catch {
                  // Fallback string extraction if parsing fails
                  itemHost = item.url.toLowerCase().trim().replace(/^www\./, '');
                }

                if (!itemHost) return false;

                // Match with PSL-aware registrable domain or hostname
                const activeRegDomain = extractRegistrableDomain(activeHost) || activeHost;
                const itemRegDomain = extractRegistrableDomain(itemHost) || itemHost;

                return activeHost === itemHost || 
                       activeHost.endsWith('.' + itemHost) || 
                       itemHost.endsWith('.' + activeHost) ||
                       (activeRegDomain && itemRegDomain && activeRegDomain === itemRegDomain);
              });
            } else {
              suggestedCredentials = [];
            }
          } catch {
            suggestedCredentials = [];
          }
        } else {
          suggestedCredentials = [];
        }

        // Filter favorite credentials
        favoriteCredentials = allCredentials.filter(item => item.favorite === true);

        // Show matching suggestions or favorites, preventing full exposure of 400+ items
        displayInitialScreen();
      }
    );
  });
}

// ─── Phishing Banner Renderer ─────────────────────────────────────────────────
function renderPhishingBanner(result: PhishingResult) {
  if (!result.isSuspicious) {
    setVisible(phishingBanner, false);
    return;
  }

  setVisible(phishingBanner, true);

  // Dynamic title & description based on threat type
  let titleKey: Parameters<typeof translate>[0];
  let descKey: Parameters<typeof translate>[0];
  switch (result.threatType) {
    case 'homograph':
      titleKey = 'phishing.homograph';
      descKey = 'phishing.homograph.desc';
      break;
    case 'confusable':
      titleKey = 'phishing.confusable';
      descKey = 'phishing.confusable.desc';
      break;
    case 'typosquat':
      titleKey = 'phishing.typosquat';
      descKey = 'phishing.typosquat.desc';
      break;
    default:
      titleKey = 'phishing.warning';
      descKey = 'phishing.warning';
  }

  // Strip leading legacy emoji prefixes from translation strings for clean SVG UI
  const stripLeadingEmoji = (raw: string) => raw.replace(/^[^\p{L}\p{N}]+/u, '').trim() || raw;
  const titleText = stripLeadingEmoji(translate(titleKey, activeLanguage));
  let descText = translate(descKey, activeLanguage);

  // Append matched domain for typosquat/confusable
  if (result.matchedDomain && (result.threatType === 'typosquat' || result.threatType === 'confusable')) {
    descText += ` ${result.matchedDomain}`;
  }

  // Build banner content safely without innerHTML
  const iconSpan = document.createElement('span');
  iconSpan.className = 'warning-icon';
  iconSpan.appendChild(
    createSvgIcon(result.threatType === 'homograph' ? 'shield-alert' : 'alert-triangle')
  );

  const textContainer = document.createElement('div');
  textContainer.className = 'phishing-text-container';

  const titleEl = document.createElement('div');
  titleEl.className = 'phishing-title';
  titleEl.textContent = titleText;
  textContainer.appendChild(titleEl);

  const descEl = document.createElement('div');
  descEl.className = 'phishing-desc';
  descEl.textContent = descText;
  textContainer.appendChild(descEl);

  if (result.details) {
    const detailsEl = document.createElement('div');
    detailsEl.className = 'phishing-domain';
    detailsEl.textContent = result.details;
    textContainer.appendChild(detailsEl);
  }

  phishingBanner.replaceChildren(iconSpan, textContainer);

  // Also notify the content script to show in-page warning
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]?.id) {
      chrome.tabs.sendMessage(tabs[0].id, {
        action: 'KalderaShield_phishing_alert',
        threatType: result.threatType,
        matchedDomain: result.matchedDomain,
        details: result.details
      });
    }
  });
}

function renderSectionHeader(label: string, count: number): HTMLDivElement {
  const header = document.createElement('div');
  header.className = 'section-header';

  const titleEl = document.createElement('span');
  titleEl.className = 'section-title';
  titleEl.textContent = label;

  const countEl = document.createElement('span');
  countEl.className = 'section-count';
  countEl.textContent = String(count);

  header.append(titleEl, countEl);
  return header;
}

function renderEmptyState(message: string): HTMLDivElement {
  const box = document.createElement('div');
  box.className = 'empty-state';

  const iconWrap = document.createElement('div');
  iconWrap.className = 'empty-state-icon';
  iconWrap.appendChild(createSvgIcon('search'));

  const text = document.createElement('p');
  text.className = 'empty-state-text';
  text.textContent = message;

  box.append(iconWrap, text);
  return box;
}

function displayInitialScreen() {
  credentialList.replaceChildren();

  if (suggestedCredentials.length > 0) {
    credentialList.appendChild(
      renderSectionHeader(translate('section.suggested', activeLanguage), suggestedCredentials.length)
    );
    renderItemsToList(suggestedCredentials);
  } else if (favoriteCredentials.length > 0) {
    const favoritesSlice = favoriteCredentials.slice(0, 10);
    credentialList.appendChild(
      renderSectionHeader(translate('section.favorites', activeLanguage), favoritesSlice.length)
    );
    renderItemsToList(favoritesSlice);
  } else {
    credentialList.appendChild(renderEmptyState(translate('search.invitation', activeLanguage)));
  }
}

function syncSearchClearButton() {
  setVisible(searchClearBtn, searchInput.value.trim().length > 0);
}

// Bind Search input globally
searchInput.oninput = (e) => {
  const q = (e.target as HTMLInputElement).value.toLowerCase().trim();
  syncSearchClearButton();
  if (q === '') {
    displayInitialScreen();
  } else {
    // Search across ALL credentials in the vault
    const filtered = allCredentials.filter(item =>
      item.title.toLowerCase().includes(q) ||
      item.username.toLowerCase().includes(q) ||
      item.url.toLowerCase().includes(q)
    );

    credentialList.replaceChildren();
    renderItemsToList(filtered);
  }
};

if (searchClearBtn) {
  searchClearBtn.addEventListener('click', () => {
    searchInput.value = '';
    syncSearchClearButton();
    displayInitialScreen();
    searchInput.focus();
  });
}

function renderItemsToList(items: CredentialItem[]) {
  if (items.length === 0) {
    credentialList.appendChild(renderEmptyState(translate('no.matching', activeLanguage)));
    return;
  }

  items.forEach(item => {
    const card = document.createElement('div');
    card.className = 'credential-item';

    const avatar = document.createElement('div');
    avatar.className = 'item-avatar';
    avatar.dataset.tone = getAvatarTone(item);
    if (item.category === 'card') {
      avatar.appendChild(createSvgIcon('credit-card'));
    } else {
      avatar.textContent = getAvatarLabel(item);
    }
    card.appendChild(avatar);

    const info = document.createElement('div');
    info.className = 'credential-info';

    const titleRow = document.createElement('div');
    titleRow.className = 'item-title-row';

    const title = document.createElement('span');
    title.className = 'item-title';
    title.textContent = item.title;
    titleRow.appendChild(title);

    if (item.favorite) {
      titleRow.appendChild(createSvgIcon('star', 'item-fav-icon'));
    }
    info.appendChild(titleRow);

    const sub = document.createElement('span');
    sub.className = 'item-subtitle';
    sub.textContent = item.username || '—';
    info.appendChild(sub);

    // If it's a localhost / local dev domain
    if (activeUrl.includes('localhost') || activeUrl.includes('127.0.0.1')) {
      const devBadge = document.createElement('span');
      devBadge.className = 'dev-indicator';
      devBadge.textContent = translate('dev.localhost', activeLanguage);
      info.appendChild(devBadge);
    }

    card.appendChild(info);

    const actions = document.createElement('div');
    actions.className = 'credential-actions';

    // Autofill button — with domain validation gate (security fix Y1)
    const fillBtn = document.createElement('button');
    fillBtn.type = 'button';
    fillBtn.className = 'btn-fill';
    fillBtn.textContent = translate('btn.fill', activeLanguage);
    fillBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      validateAndAutofill(item);
    });
    actions.appendChild(fillBtn);

    // Copy Username icon
    const copyUserBtn = document.createElement('button');
    copyUserBtn.type = 'button';
    copyUserBtn.className = 'btn-icon';
    copyUserBtn.appendChild(createSvgIcon('user'));
    copyUserBtn.title = translate('item.username', activeLanguage);
    copyUserBtn.setAttribute('aria-label', translate('item.username', activeLanguage));
    copyUserBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      copyToClipboardSecurely(item.username, false);
    });
    actions.appendChild(copyUserBtn);

    // Copy Password icon
    if (item.password) {
      const copyPassBtn = document.createElement('button');
      copyPassBtn.type = 'button';
      copyPassBtn.className = 'btn-icon';
      copyPassBtn.appendChild(createSvgIcon('key'));
      copyPassBtn.title = translate('item.password', activeLanguage);
      copyPassBtn.setAttribute('aria-label', translate('item.password', activeLanguage));
      copyPassBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        copyToClipboardSecurely(item.password || '', true);
      });
      actions.appendChild(copyPassBtn);
    }

    // On-demand 2FA / TOTP code copy + fill (raw TOTP secret stays in desktop app)
    if (item.hasTotp) {
      const copyTotpBtn = document.createElement('button');
      copyTotpBtn.type = 'button';
      copyTotpBtn.className = 'btn-icon btn-icon-totp';
      copyTotpBtn.textContent = '2FA';
      copyTotpBtn.title = translate('item.totp', activeLanguage);
      copyTotpBtn.setAttribute('aria-label', translate('item.totp', activeLanguage));
      copyTotpBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        chrome.runtime.sendMessage(
          { action: 'get_totp_code', id: item.id },
          (res: { code?: string; locked?: boolean; error?: string } | undefined) => {
            if (res?.code) {
              const cleanCode = normalizeTotpCode(res.code);
              copyToClipboardSecurely(cleanCode, true);
              chrome.runtime.sendMessage({ action: 'autofill_totp', code: cleanCode });
            } else {
              showToast(translate('no.matching', activeLanguage));
            }
          },
        );
      });
      actions.appendChild(copyTotpBtn);
    }

    card.appendChild(actions);

    // Clicking card fills automatically — with domain validation gate (security fix Y1)
    card.addEventListener('click', () => {
      validateAndAutofill(item);
    });

    credentialList.appendChild(card);
  });
}

/**
 * Security gate: Validates that the credential's domain matches the active tab's
 * domain before allowing autofill. Prevents phishing attacks where a user manually
 * selects a credential and fills it into a malicious page. (Security fix Y1)
 */
function collectCredentialDomains(item: CredentialItem): string[] {
  const domains: string[] = [];
  const rawUrls = [item.url, ...(Array.isArray(item.additionalUrls) ? item.additionalUrls : [])];
  for (const raw of rawUrls) {
    if (!raw || !raw.trim()) continue;
    const domain = extractRegistrableDomainFromUrl(raw.startsWith('http') ? raw : `https://${raw}`);
    if (domain && !domains.includes(domain)) {
      domains.push(domain);
    }
  }
  return domains;
}

function validateAndAutofill(item: CredentialItem): void {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const activeTab = tabs[0];
    const tabUrl = activeTab?.url || '';

    // Only http(s) pages can ever be autofilled
    if (!tabUrl || (!tabUrl.startsWith('http://') && !tabUrl.startsWith('https://'))) {
      showToast(translate('no.matching', activeLanguage));
      return;
    }

    // Payment cards require HTTPS and explicit on-demand card fetch
    if (item.category === 'card') {
      if (!tabUrl.startsWith('https://')) {
        showToast(translate('phishing.autofill.blocked', activeLanguage));
        return;
      }
      chrome.runtime.sendMessage(
        { action: 'get_card_details', id: item.id },
        (res: { card?: Record<string, string>; locked?: boolean } | undefined) => {
          if (!res?.card) {
            showToast(translate('no.matching', activeLanguage));
            return;
          }
          chrome.runtime.sendMessage(
            { action: 'autofill_card', card: res.card },
            (fillRes: { status?: string } | undefined) => {
              if (fillRes?.status === 'ok') {
                showToast(translate('copied.feedback', activeLanguage));
              }
            },
          );
        },
      );
      return;
    }

    // M5: Insecure HTTP pages require explicit user confirmation per fill —
    // credentials transmitted to an unencrypted page can be observed on the network.
    if (tabUrl.startsWith('http://')) {
      showInsecureHttpWarning(item, tabUrl);
      return;
    }

    const tabDomain = extractRegistrableDomainFromUrl(tabUrl);
    const credDomains = collectCredentialDomains(item);

    // If credential has a matching primary or additional domain → proceed directly
    if (tabDomain && credDomains.includes(tabDomain)) {
      sendAutofillMessage(item);
      return;
    }

    // Domain mismatch or URL-less credential detected — show confirmation warning (R-3)
    showDomainMismatchWarning(item, tabDomain, credDomains[0] || '');
  });
}

/**
 * Shows an insecure-connection (HTTP) warning overlay in the popup.
 * Autofill into unencrypted pages is opt-in per fill (M5).
 */
function showInsecureHttpWarning(item: CredentialItem, tabUrl: string): void {
  const existing = document.getElementById('insecureHttpOverlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'insecureHttpOverlay';
  overlay.className = 'modal-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');

  const dialog = document.createElement('div');
  dialog.className = 'modal-dialog';

  const icon = document.createElement('div');
  icon.className = 'modal-icon-badge';
  icon.appendChild(createSvgIcon('unlock'));

  const title = document.createElement('div');
  title.className = 'modal-title';
  title.textContent = translate('insecure.title', activeLanguage);

  const desc = document.createElement('div');
  desc.className = 'modal-desc';
  desc.textContent = translate('insecure.desc', activeLanguage);

  const urlBox = document.createElement('div');
  urlBox.className = 'modal-detail-box';
  const urlRow = document.createElement('div');
  const urlStrong = document.createElement('span');
  urlStrong.className = 'modal-detail-label-danger';
  urlStrong.textContent = `${translate('mismatch.page', activeLanguage)}: `;
  const urlSpan = document.createElement('span');
  urlSpan.className = 'modal-detail-value';
  urlSpan.textContent = tabUrl;
  urlRow.append(urlStrong, urlSpan);
  urlBox.appendChild(urlRow);
  desc.appendChild(urlBox);

  const closeOverlay = () => {
    document.removeEventListener('keydown', onKeyDown);
    overlay.remove();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') closeOverlay();
  };
  document.addEventListener('keydown', onKeyDown);

  const btnRow = document.createElement('div');
  btnRow.className = 'modal-actions';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'btn-modal-cancel';
  cancelBtn.textContent = translate('mismatch.cancel', activeLanguage);
  cancelBtn.addEventListener('click', closeOverlay);

  const proceedBtn = document.createElement('button');
  proceedBtn.type = 'button';
  proceedBtn.className = 'btn-modal-danger';
  proceedBtn.textContent = translate('mismatch.proceed', activeLanguage);
  proceedBtn.addEventListener('click', () => {
    closeOverlay();
    sendAutofillMessage(item, true /* userConfirmedMismatch: explicit HTTP opt-in (M5) */);
  });

  btnRow.append(cancelBtn, proceedBtn);
  dialog.append(icon, title, desc, btnRow);
  overlay.appendChild(dialog);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeOverlay();
  });
  document.body.appendChild(overlay);
}

/**
 * Shows a domain mismatch warning overlay in the popup.
 * User must explicitly confirm to proceed with autofill. (Security fix Y1 / R-3)
 */
function showDomainMismatchWarning(item: CredentialItem, tabDomain: string, credDomain: string): void {
  const existing = document.getElementById('domainMismatchOverlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'domainMismatchOverlay';
  overlay.className = 'modal-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');

  const dialog = document.createElement('div');
  dialog.className = 'modal-dialog';

  const icon = document.createElement('div');
  icon.className = 'modal-icon-badge';
  icon.appendChild(createSvgIcon('alert-triangle'));

  const title = document.createElement('div');
  title.className = 'modal-title';
  title.textContent = translate('mismatch.title', activeLanguage);

  const desc = document.createElement('div');
  desc.className = 'modal-desc';
  desc.textContent = translate('mismatch.desc', activeLanguage);

  const detailBox = document.createElement('div');
  detailBox.className = 'modal-detail-box';

  const credLine = document.createElement('div');
  const credStrong = document.createElement('span');
  credStrong.className = 'modal-detail-label-safe';
  credStrong.textContent = `${translate('mismatch.cred', activeLanguage)}: `;
  const credSpan = document.createElement('span');
  credSpan.className = 'modal-detail-value';
  credSpan.textContent = credDomain || '—';
  credLine.append(credStrong, credSpan);

  const pageLine = document.createElement('div');
  const pageStrong = document.createElement('span');
  pageStrong.className = 'modal-detail-label-danger';
  pageStrong.textContent = `${translate('mismatch.page', activeLanguage)}: `;
  const pageSpan = document.createElement('span');
  pageSpan.className = 'modal-detail-value';
  pageSpan.textContent = tabDomain;
  pageLine.append(pageStrong, pageSpan);

  detailBox.append(credLine, pageLine);
  desc.appendChild(detailBox);

  const closeOverlay = () => {
    document.removeEventListener('keydown', onKeyDown);
    overlay.remove();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') closeOverlay();
  };
  document.addEventListener('keydown', onKeyDown);

  const btnRow = document.createElement('div');
  btnRow.className = 'modal-actions';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'btn-modal-cancel';
  cancelBtn.textContent = translate('mismatch.cancel', activeLanguage);
  cancelBtn.addEventListener('click', closeOverlay);

  const proceedBtn = document.createElement('button');
  proceedBtn.type = 'button';
  proceedBtn.className = 'btn-modal-danger';
  proceedBtn.textContent = translate('mismatch.proceed', activeLanguage);
  proceedBtn.addEventListener('click', () => {
    closeOverlay();
    sendAutofillMessage(item, true /* userConfirmedMismatch */);
  });

  btnRow.append(cancelBtn, proceedBtn);
  dialog.append(icon, title, desc, btnRow);
  overlay.appendChild(dialog);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeOverlay();
  });

  document.body.appendChild(overlay);
}

/**
 * Sends the autofill message to background, which forwards to the active tab's content script.
 * Includes the credential's target domain and confirmation state for background-side validation.
 *
 * `item` comes from `list_credentials`, which the native host answers with an empty
 * password on purpose: the popup list is unfiltered, so shipping every stored secret
 * in one message would let a compromised popup dump the whole vault. Fill therefore
 * asks for the single entry's password first, via `query_credentials`, which the host
 * only answers for a URL it can match.
 */
function sendAutofillMessage(item: CredentialItem, userConfirmedMismatch = false): void {
  const credDomains = collectCredentialDomains(item);
  const credDomain = credDomains[0] || '';

  const dispatch = (username: string, password: string) => {
    chrome.runtime.sendMessage(
      {
        action: 'autofill_page',
        username,
        password: password || '',
        targetDomain: credDomain,
        additionalDomains: credDomains.slice(1),
        userConfirmedMismatch,
      },
      (response: { status?: string; reason?: string } | undefined) => {
        if (response && response.status === 'blocked') {
          showToast(translate('phishing.autofill.blocked', activeLanguage));
        }
      }
    );
  };

  if (item.password) {
    dispatch(item.username, item.password);
    return;
  }

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const pageUrl = tabs[0]?.url || '';
    if (!pageUrl) {
      dispatch(item.username, '');
      return;
    }

    chrome.runtime.sendMessage(
      { action: 'query_credentials', url: pageUrl },
      (response: { locked?: boolean; credentials?: CredentialItem[]; error?: string } | undefined) => {
        if (!response || response.locked || !response.credentials?.length) {
          showToast(translate('no.matching', activeLanguage));
          return;
        }
        const match =
          response.credentials.find((c) => c.id === item.id) || response.credentials[0]!;
        dispatch(match.username ?? item.username, match.password ?? '');
      }
    );
  });
}

// Initial load
refreshUI();
