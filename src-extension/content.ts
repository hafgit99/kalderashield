import {
  translate,
  getPreferredLanguage,
  syncExtensionLanguageFromStorage,
  subscribeExtensionLanguageChanges,
  ExtensionLanguage,
} from './i18n';
import { extractRegistrableDomain, extractRegistrableDomainFromUrl, isSuspiciousIdnHostname } from './psl-utils';
import { sanitizeCredentialTitle } from './titleSanitizer';
import { fillTotpOnPage } from './totpAutofill';

let activeLanguage: ExtensionLanguage = getPreferredLanguage();
syncExtensionLanguageFromStorage((lang) => {
  activeLanguage = lang;
});
subscribeExtensionLanguageChanges((lang) => {
  activeLanguage = lang;
});

// Inline UI styles live strictly inside the closed Shadow DOM (EXTENSION_SHADOW_STYLES)
// so host website CSS rules (e.g., `form button { width: 100% !important }`) can never
// distort KalderaShield badges, dropdowns, or banners.

// ─── Content Phishing Detection Engine ─────────────────────────────────────────
let activePhishingThreat: any = null;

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
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i]![j] = Math.min(dp[i]![j]!, dp[i - 2]![j - 2]! + cost);
      }
    }
  }
  return dp[m]![n]!;
}

function checkContentPhishing(url: string, trustedDomains: string[] = []): any {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.toLowerCase();

    // 1. IDN Punycode homograph detection
    // P2-17 / R-2: Exempt well-known internationalized TLDs from unconditional flagging
    if (isSuspiciousIdnHostname(hostname)) {
      return { isSuspicious: true, threatType: 'homograph', details: hostname };
    }

    // 2. Non-ASCII / Unicode confusable detection
    const asciiRegex = /^[\x00-\x7F]*$/;
    if (!asciiRegex.test(hostname)) {
      const isConf = hasConfusableChars(hostname);
      return { isSuspicious: true, threatType: isConf ? 'confusable' : 'homograph', details: hostname };
    }

    // 3. Confusable character substitution in ASCII domain
    const activeDomain = extractRegistrableDomain(hostname);
    if (hasConfusableChars(activeDomain)) {
      const normalized = normalizeConfusables(activeDomain);
      for (const trusted of trustedDomains) {
        if (normalized === trusted && activeDomain !== trusted) {
          return { isSuspicious: true, threatType: 'confusable', matchedDomain: trusted, details: activeDomain };
        }
      }
    }

    // 4. Typo-squatting
    if (trustedDomains.length > 0) {
      for (const trusted of trustedDomains) {
        if (activeDomain === trusted) continue;
        const dist = levenshteinDistance(activeDomain, trusted);
        const maxLen = Math.max(activeDomain.length, trusted.length);
        const similarity = 1 - dist / maxLen;

        if (similarity >= 0.85 && dist > 0 && dist <= 3) {
          return { isSuspicious: true, threatType: 'typosquat', matchedDomain: trusted, details: activeDomain };
        }

        const normalizedActive = normalizeConfusables(activeDomain);
        const normalizedTrusted = normalizeConfusables(trusted);
        if (normalizedActive === normalizedTrusted && activeDomain !== trusted) {
          return { isSuspicious: true, threatType: 'confusable', matchedDomain: trusted, details: activeDomain };
        }
      }
    }
  } catch {}
  return null;
}

let shadowHost: HTMLElement | null = null;
let shadowRootRef: ShadowRoot | null = null;
let badgeLayerRef: HTMLDivElement | null = null;

const BADGE_SIZE_PX = 24;
const EXTENSION_SHADOW_STYLES = `
  :host {
    all: initial !important;
    font-family: 'Inter', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
  }
  .KalderaShield-badge-layer {
    position: fixed !important;
    top: 0 !important;
    left: 0 !important;
    width: 0 !important;
    height: 0 !important;
    overflow: visible !important;
    pointer-events: none !important;
    z-index: 2147483646 !important;
  }
  .KalderaShield-icon-btn {
    all: unset !important;
    position: fixed !important;
    box-sizing: border-box !important;
    width: 24px !important;
    min-width: 24px !important;
    max-width: 24px !important;
    height: 24px !important;
    min-height: 24px !important;
    max-height: 24px !important;
    margin: 0 !important;
    padding: 0 !important;
    border-radius: 7px !important;
    background: linear-gradient(145deg, #171b23, #0e1015) !important;
    color: #ff8248 !important;
    border: 1px solid rgba(255, 107, 43, 0.36) !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    cursor: pointer !important;
    pointer-events: auto !important;
    z-index: 2147483646 !important;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.06) !important;
    opacity: 0.94 !important;
    line-height: 1 !important;
    transition: opacity 0.16s ease, transform 0.16s ease, background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease !important;
  }
  .KalderaShield-icon-btn:hover {
    opacity: 1 !important;
    background: linear-gradient(145deg, #211815, #14171f) !important;
    border-color: rgba(255, 107, 43, 0.72) !important;
    color: #ffa577 !important;
    box-shadow: 0 3px 12px rgba(255, 107, 43, 0.25) !important;
    transform: scale(1.06) !important;
  }
  .KalderaShield-icon-btn svg {
    width: 12px !important;
    height: 12px !important;
    display: block !important;
    flex-shrink: 0 !important;
  }
  @keyframes KalderaShield-fade-in {
    from { opacity: 0; transform: translateY(-4px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .KalderaShield-dropdown {
    position: fixed !important;
    z-index: 2147483647 !important;
    background: linear-gradient(180deg, rgba(18, 20, 26, 0.98) 0%, rgba(11, 13, 17, 0.99) 100%) !important;
    border: 1px solid rgba(255, 107, 43, 0.24) !important;
    border-radius: 16px !important;
    box-shadow: 0 22px 54px rgba(0, 0, 0, 0.66), 0 0 0 1px rgba(255, 255, 255, 0.04) inset, 0 1px 0 rgba(255, 130, 72, 0.26) inset !important;
    padding: 10px !important;
    display: flex !important;
    flex-direction: column !important;
    gap: 6px !important;
    max-height: 410px !important;
    overflow-y: auto !important;
    backdrop-filter: blur(16px) !important;
    -webkit-backdrop-filter: blur(16px) !important;
    font-size: 13px !important;
    color: #edeff3 !important;
    box-sizing: border-box !important;
    -webkit-font-smoothing: antialiased !important;
    animation: KalderaShield-fade-in 0.16s cubic-bezier(0.16, 1, 0.3, 1) !important;
  }
  .KalderaShield-dropdown-header {
    display: flex !important;
    align-items: center !important;
    justify-content: space-between !important;
    gap: 8px !important;
    padding: 2px 4px 7px 4px !important;
    border-bottom: 1px solid rgba(255, 255, 255, 0.07) !important;
  }
  .KalderaShield-dropdown-brand {
    display: flex !important;
    align-items: center !important;
    gap: 7px !important;
    min-width: 0 !important;
  }
  .KalderaShield-dropdown-brand-icon {
    width: 22px !important;
    height: 22px !important;
    border-radius: 7px !important;
    background: linear-gradient(135deg, rgba(255, 107, 43, 0.22), rgba(255, 107, 43, 0.08)) !important;
    border: 1px solid rgba(255, 107, 43, 0.38) !important;
    color: #ff8248 !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    flex-shrink: 0 !important;
  }
  .KalderaShield-dropdown-brand-icon svg {
    width: 12px !important;
    height: 12px !important;
  }
  .KalderaShield-dropdown-brand-name {
    font-size: 12px !important;
    font-weight: 800 !important;
    letter-spacing: -0.01em !important;
    color: #f3f5f8 !important;
    white-space: nowrap !important;
  }
  .KalderaShield-dropdown-pill {
    display: inline-flex !important;
    align-items: center !important;
    gap: 4px !important;
    padding: 2px 7px !important;
    border-radius: 999px !important;
    background: rgba(45, 212, 191, 0.1) !important;
    border: 1px solid rgba(45, 212, 191, 0.26) !important;
    color: #2dd4bf !important;
    font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
    font-size: 9.5px !important;
    font-weight: 700 !important;
    letter-spacing: 0.03em !important;
    white-space: nowrap !important;
    flex-shrink: 0 !important;
  }
  .KalderaShield-dropdown-pill-dot {
    width: 5px !important;
    height: 5px !important;
    border-radius: 999px !important;
    background: #2dd4bf !important;
  }
  .KalderaShield-dropdown-divider {
    height: 1px !important;
    background: rgba(255, 255, 255, 0.07) !important;
    margin: 2px 2px !important;
  }
  .KalderaShield-dropdown-locked {
    padding: 10px 11px !important;
    border-radius: 11px !important;
    background: #14171e !important;
    border: 1px solid rgba(255, 255, 255, 0.08) !important;
    color: #949ca8 !important;
    font-size: 12px !important;
    display: flex !important;
    align-items: center !important;
    gap: 10px !important;
    box-sizing: border-box !important;
  }
  .KalderaShield-dropdown-locked-clickable {
    cursor: pointer !important;
    transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.12s ease !important;
  }
  .KalderaShield-dropdown-locked-clickable:hover {
    background: #191d26 !important;
    border-color: rgba(255, 107, 43, 0.42) !important;
  }
  .KalderaShield-dropdown-badge {
    width: 32px !important;
    height: 32px !important;
    border-radius: 9px !important;
    background: linear-gradient(145deg, rgba(255, 107, 43, 0.18), rgba(255, 107, 43, 0.07)) !important;
    border: 1px solid rgba(255, 107, 43, 0.34) !important;
    color: #ff9c6e !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    flex-shrink: 0 !important;
    font-size: 13px !important;
    font-weight: 800 !important;
  }
  .KalderaShield-dropdown-badge-warn {
    background: rgba(239, 68, 68, 0.16) !important;
    border-color: rgba(239, 68, 68, 0.36) !important;
    color: #fca5a5 !important;
  }
  .KalderaShield-dropdown-badge svg {
    width: 15px !important;
    height: 15px !important;
  }
  .KalderaShield-dropdown-copy {
    display: flex !important;
    flex-direction: column !important;
    gap: 2px !important;
    min-width: 0 !important;
    flex: 1 !important;
    text-align: left !important;
  }
  .KalderaShield-dropdown-locked-title {
    font-size: 12.5px !important;
    font-weight: 700 !important;
    color: #f3f5f8 !important;
    line-height: 1.25 !important;
  }
  .KalderaShield-dropdown-locked-sub {
    font-size: 11px !important;
    color: #949ca8 !important;
    line-height: 1.3 !important;
  }
  .KalderaShield-gen-trigger {
    padding: 9px 10px !important;
    border-radius: 11px !important;
    background: linear-gradient(135deg, rgba(255, 107, 43, 0.11), rgba(24, 28, 36, 0.92)) !important;
    border: 1px solid rgba(255, 107, 43, 0.24) !important;
    display: flex !important;
    align-items: center !important;
    gap: 10px !important;
    cursor: pointer !important;
    transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.12s ease !important;
    box-sizing: border-box !important;
  }
  .KalderaShield-gen-trigger:hover {
    background: linear-gradient(135deg, rgba(255, 107, 43, 0.18), rgba(29, 33, 42, 0.96)) !important;
    border-color: rgba(255, 107, 43, 0.48) !important;
  }
  .KalderaShield-gen-trigger-label {
    font-size: 12.5px !important;
    font-weight: 700 !important;
    color: #f3f5f8 !important;
    flex: 1 !important;
    text-align: left !important;
    white-space: nowrap !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
  }
  .KalderaShield-gen-trigger-chevron {
    width: 15px !important;
    height: 15px !important;
    color: #949ca8 !important;
    flex-shrink: 0 !important;
    transition: transform 0.15s ease, color 0.15s ease !important;
  }
  .KalderaShield-dropdown-item:hover .KalderaShield-gen-trigger-chevron,
  .KalderaShield-gen-trigger:hover .KalderaShield-gen-trigger-chevron {
    color: #ff8248 !important;
    transform: translateX(2px) !important;
  }
  .KalderaShield-gen-panel {
    margin-top: 2px !important;
    padding: 11px !important;
    border-radius: 12px !important;
    background: #13161d !important;
    border: 1px solid rgba(255, 107, 43, 0.22) !important;
    display: flex !important;
    flex-direction: column !important;
    gap: 9px !important;
    box-sizing: border-box !important;
  }
  .KalderaShield-gen-header {
    display: flex !important;
    align-items: center !important;
    justify-content: space-between !important;
    gap: 8px !important;
  }
  .KalderaShield-gen-label {
    font-size: 10px !important;
    font-weight: 700 !important;
    color: #9ca5b4 !important;
    text-transform: uppercase !important;
    letter-spacing: 0.06em !important;
  }
  .KalderaShield-gen-lengths {
    display: flex !important;
    align-items: center !important;
    gap: 3px !important;
    background: #0a0c10 !important;
    padding: 2px !important;
    border-radius: 8px !important;
    border: 1px solid rgba(255, 255, 255, 0.08) !important;
  }
  .KalderaShield-gen-len-btn {
    padding: 3px 8px !important;
    border-radius: 6px !important;
    border: 1px solid transparent !important;
    background: transparent !important;
    color: #949ca8 !important;
    font-family: 'JetBrains Mono', ui-monospace, monospace !important;
    font-size: 10.5px !important;
    font-weight: 700 !important;
    cursor: pointer !important;
    line-height: 1.3 !important;
    transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease !important;
  }
  .KalderaShield-gen-len-btn.active {
    background: rgba(255, 107, 43, 0.18) !important;
    border-color: rgba(255, 107, 43, 0.44) !important;
    color: #ff9c6e !important;
  }
  .KalderaShield-gen-preview-row {
    display: flex !important;
    align-items: center !important;
    gap: 8px !important;
    background: #090b0f !important;
    border: 1px solid rgba(255, 255, 255, 0.09) !important;
    border-radius: 10px !important;
    padding: 9px 10px !important;
    box-sizing: border-box !important;
  }
  .KalderaShield-gen-preview {
    flex: 1 !important;
    font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace !important;
    font-size: 12.5px !important;
    font-weight: 600 !important;
    line-height: 1.45 !important;
    letter-spacing: 0.35px !important;
    word-break: break-all !important;
    user-select: all !important;
    color: #edeff3 !important;
  }
  .KalderaShield-char-letter {
    color: #f3f5f8 !important;
  }
  .KalderaShield-char-digit {
    color: #fbbf24 !important;
  }
  .KalderaShield-char-symbol {
    color: #2dd4bf !important;
  }
  .KalderaShield-char-masked {
    color: #88919e !important;
    letter-spacing: 1.5px !important;
  }
  .KalderaShield-gen-eye-btn {
    flex-shrink: 0 !important;
    background: #1a1e27 !important;
    border: 1px solid rgba(255, 255, 255, 0.1) !important;
    color: #c2c8d2 !important;
    border-radius: 7px !important;
    width: 28px !important;
    height: 28px !important;
    padding: 0 !important;
    cursor: pointer !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease !important;
  }
  .KalderaShield-gen-eye-btn svg {
    width: 14px !important;
    height: 14px !important;
  }
  .KalderaShield-gen-eye-btn:hover {
    background: #242a36 !important;
    border-color: rgba(255, 107, 43, 0.38) !important;
    color: #ff9c6e !important;
  }
  .KalderaShield-gen-actions {
    display: flex !important;
    align-items: center !important;
    gap: 6px !important;
    flex-wrap: wrap !important;
  }
  .KalderaShield-gen-btn {
    padding: 8px 11px !important;
    border-radius: 9px !important;
    font-size: 11.5px !important;
    font-weight: 700 !important;
    cursor: pointer !important;
    border: 1px solid transparent !important;
    transition: background-color 0.15s ease, transform 0.1s ease, filter 0.15s ease !important;
    line-height: 1.2 !important;
  }
  .KalderaShield-gen-btn:active {
    transform: scale(0.97) !important;
  }
  .KalderaShield-gen-btn-primary {
    flex: 1 !important;
    background: linear-gradient(135deg, #ff6b2b, #ff8547) !important;
    color: #090a0c !important;
    box-shadow: 0 4px 14px rgba(255, 107, 43, 0.28) !important;
  }
  .KalderaShield-gen-btn-primary:hover {
    filter: brightness(1.08) !important;
  }
  .KalderaShield-gen-btn-secondary {
    background: #1c202a !important;
    color: #d6dce6 !important;
    border-color: rgba(255, 255, 255, 0.1) !important;
  }
  .KalderaShield-gen-btn-secondary:hover {
    background: #252b38 !important;
    border-color: rgba(255, 255, 255, 0.18) !important;
  }
  .KalderaShield-banner-update {
    border-color: rgba(255, 107, 43, 0.35) !important;
  }
  .KalderaShield-banner-btn-update {
    background: #ff6b2b !important;
    color: #090a0c !important;
  }
  .KalderaShield-banner-btn-update:hover {
    background: #ff8248 !important;
  }
  .KalderaShield-banner-btn-secondary {
    background: #20242c !important;
    color: #d6dce6 !important;
    border: 1px solid rgba(255, 255, 255, 0.12) !important;
  }
  .KalderaShield-banner-btn-secondary:hover {
    background: #282d37 !important;
  }
  .KalderaShield-banner-select {
    margin-top: 6px !important;
    background: #121419 !important;
    color: #edeff3 !important;
    border: 1px solid rgba(255, 255, 255, 0.14) !important;
    border-radius: 7px !important;
    padding: 4px 8px !important;
    font-size: 11px !important;
    max-width: 240px !important;
    cursor: pointer !important;
  }
  .KalderaShield-dropdown-item {
    padding: 9px 10px !important;
    border-radius: 11px !important;
    background: #14171e !important;
    border: 1px solid rgba(255, 255, 255, 0.06) !important;
    cursor: pointer !important;
    display: flex !important;
    align-items: center !important;
    gap: 10px !important;
    transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.12s ease !important;
    color: #edeff3 !important;
  }
  .KalderaShield-dropdown-item:hover {
    background: #1a1f29 !important;
    border-color: rgba(255, 107, 43, 0.42) !important;
  }
  .KalderaShield-dropdown-title {
    font-weight: 700 !important;
    color: #f3f5f8 !important;
    font-size: 12.5px !important;
    white-space: nowrap !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
  }
  .KalderaShield-dropdown-user {
    font-size: 11px !important;
    font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
    color: #949ca8 !important;
    white-space: nowrap !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
  }
  .KalderaShield-phishing-alert-banner {
    position: fixed !important;
    top: 12px !important;
    left: 50% !important;
    transform: translateX(-50%) translateY(-20px) !important;
    z-index: 2147483647 !important;
    width: 90% !important;
    max-width: 600px !important;
    background: linear-gradient(135deg, rgba(190, 42, 42, 0.96) 0%, rgba(153, 27, 27, 0.98) 100%) !important;
    border: 1px solid rgba(248, 113, 113, 0.4) !important;
    border-radius: 12px !important;
    padding: 12px 16px !important;
    color: #ffffff !important;
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.45) !important;
    display: flex !important;
    align-items: center !important;
    gap: 12px !important;
    opacity: 0 !important;
    transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1) !important;
    box-sizing: border-box !important;
  }
  .KalderaShield-phishing-alert-banner.show {
    transform: translateX(-50%) translateY(0) !important;
    opacity: 1 !important;
  }
  .KalderaShield-phishing-alert-icon {
    font-size: 24px !important;
    flex-shrink: 0 !important;
  }
  .KalderaShield-phishing-alert-info {
    display: flex !important;
    flex-direction: column !important;
    gap: 2px !important;
    flex: 1 !important;
  }
  .KalderaShield-phishing-alert-title {
    font-weight: 700 !important;
    font-size: 14px !important;
    color: #ffffff !important;
  }
  .KalderaShield-phishing-alert-desc {
    font-size: 12px !important;
    color: #fecdd3 !important;
  }
  .KalderaShield-phishing-alert-domain {
    font-family: monospace !important;
    background: rgba(0, 0, 0, 0.24) !important;
    padding: 2px 6px !important;
    border-radius: 4px !important;
    font-size: 11px !important;
    color: #fde68a !important;
    display: inline-block !important;
    margin-top: 4px !important;
  }
  .KalderaShield-phishing-alert-btn {
    background: rgba(255, 255, 255, 0.18) !important;
    border: 1px solid rgba(255, 255, 255, 0.35) !important;
    color: #ffffff !important;
    padding: 6px 12px !important;
    border-radius: 7px !important;
    font-size: 12px !important;
    font-weight: 600 !important;
    cursor: pointer !important;
    flex-shrink: 0 !important;
  }
  .KalderaShield-phishing-alert-btn:hover {
    background: rgba(255, 255, 255, 0.28) !important;
  }
  .KalderaShield-banner {
    position: fixed !important;
    top: 12px !important;
    right: 12px !important;
    z-index: 2147483647 !important;
    background: #0e1014 !important;
    border: 1px solid rgba(255, 255, 255, 0.12) !important;
    border-radius: 13px !important;
    padding: 12px 15px !important;
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.52) !important;
    display: flex !important;
    align-items: center !important;
    gap: 14px !important;
    color: #edeff3 !important;
    transform: translateY(-20px) !important;
    opacity: 0 !important;
    transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1) !important;
    box-sizing: border-box !important;
  }
  .KalderaShield-banner.show {
    transform: translateY(0) !important;
    opacity: 1 !important;
  }
  .KalderaShield-banner-info {
    display: flex !important;
    align-items: center !important;
    gap: 11px !important;
  }
  .KalderaShield-banner-logo {
    width: 30px !important;
    height: 30px !important;
    background: #15181e !important;
    border: 1px solid rgba(255, 107, 43, 0.34) !important;
    border-radius: 8px !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    color: #ff9c6e !important;
    flex-shrink: 0 !important;
  }
  .KalderaShield-banner-text {
    display: flex !important;
    flex-direction: column !important;
    gap: 2px !important;
  }
  .KalderaShield-banner-title {
    font-weight: 700 !important;
    font-size: 13px !important;
    color: #edeff3 !important;
  }
  .KalderaShield-banner-desc {
    font-size: 11.5px !important;
    color: #949ca8 !important;
  }
  .KalderaShield-banner-actions {
    display: flex !important;
    gap: 8px !important;
  }
  .KalderaShield-banner-btn {
    padding: 6px 12px !important;
    border-radius: 7px !important;
    font-size: 12px !important;
    font-weight: 600 !important;
    cursor: pointer !important;
    border: 1px solid transparent !important;
  }
  .KalderaShield-banner-btn-save {
    background: #ff6b2b !important;
    color: #090a0c !important;
  }
  .KalderaShield-banner-btn-save:hover {
    background: #ff8248 !important;
  }
  .KalderaShield-banner-btn-dismiss {
    background: #20242c !important;
    border-color: rgba(255, 255, 255, 0.1) !important;
    color: #949ca8 !important;
  }
  .KalderaShield-banner-btn-dismiss:hover {
    background: #282d37 !important;
    color: #edeff3 !important;
  }
`;

function getKalderaShieldShadowRoot(): ShadowRoot {
  if (!shadowHost || !shadowHost.isConnected) {
    shadowHost = document.createElement('KalderaShield-autofill-host');
    shadowHost.id = 'KalderaShield-root-host';
    shadowHost.style.cssText = 'position: fixed !important; top: 0 !important; left: 0 !important; width: 0 !important; height: 0 !important; overflow: visible !important; z-index: 2147483647 !important; pointer-events: none !important; border: none !important; margin: 0 !important; padding: 0 !important;';

    shadowRootRef = shadowHost.attachShadow({ mode: 'closed' });

    const styleEl = document.createElement('style');
    styleEl.textContent = EXTENSION_SHADOW_STYLES;
    shadowRootRef.appendChild(styleEl);

    const layer = document.createElement('div');
    layer.className = 'KalderaShield-badge-layer';
    shadowRootRef.appendChild(layer);
    badgeLayerRef = layer;

    (document.body || document.documentElement).appendChild(shadowHost);
  }
  if (!badgeLayerRef || !badgeLayerRef.isConnected) {
    const existingLayer = shadowRootRef!.querySelector('.KalderaShield-badge-layer') as HTMLDivElement | null;
    if (existingLayer) {
      badgeLayerRef = existingLayer;
    } else {
      const layer = document.createElement('div');
      layer.className = 'KalderaShield-badge-layer';
      shadowRootRef!.appendChild(layer);
      badgeLayerRef = layer;
    }
  }
  return shadowRootRef!;
}

function getBadgeLayer(): HTMLDivElement {
  getKalderaShieldShadowRoot();
  return badgeLayerRef!;
}

function safeSendMessage(payload: Record<string, unknown>, callback?: (response: any) => void): void {
  if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') {
    return;
  }
  try {
    if (callback) {
      chrome.runtime.sendMessage(payload, (response) => {
        void chrome.runtime?.lastError;
        callback(response);
      });
    } else {
      chrome.runtime.sendMessage(payload, () => {
        void chrome.runtime?.lastError;
      });
    }
  } catch {
    // Extension context invalidated after reload/update
  }
}

function showInPagePhishingBanner(result: any) {
  const root = getKalderaShieldShadowRoot();
  if (root.querySelector('.KalderaShield-phishing-alert-banner')) return;

  const banner = document.createElement('div');
  banner.className = 'KalderaShield-phishing-alert-banner';
  banner.style.pointerEvents = 'auto';

  const icon = document.createElement('div');
  icon.className = 'KalderaShield-phishing-alert-icon';
  icon.textContent = result.threatType === 'homograph' ? '🛡️' : 
                     result.threatType === 'confusable' ? '🔤' :
                     result.threatType === 'typosquat' ? '🎯' : '⚠️';

  const info = document.createElement('div');
  info.className = 'KalderaShield-phishing-alert-info';

  const title = document.createElement('span');
  title.className = 'KalderaShield-phishing-alert-title';
  
  let titleKey = 'phishing.warning';
  let descKey = 'phishing.warning';
  if (result.threatType === 'homograph') {
    titleKey = 'phishing.homograph';
    descKey = 'phishing.homograph.desc';
  } else if (result.threatType === 'confusable') {
    titleKey = 'phishing.confusable';
    descKey = 'phishing.confusable.desc';
  } else if (result.threatType === 'typosquat') {
    titleKey = 'phishing.typosquat';
    descKey = 'phishing.typosquat.desc';
  }

  title.textContent = translate(titleKey as any, activeLanguage);

  const desc = document.createElement('span');
  desc.className = 'KalderaShield-phishing-alert-desc';
  let descText = translate(descKey as any, activeLanguage);
  if (result.matchedDomain && (result.threatType === 'typosquat' || result.threatType === 'confusable')) {
    descText += ` ${result.matchedDomain}`;
  }
  desc.textContent = descText;

  info.appendChild(title);
  info.appendChild(desc);

  if (result.details) {
    const details = document.createElement('span');
    details.className = 'KalderaShield-phishing-alert-domain';
    details.textContent = result.details;
    info.appendChild(details);
  }

  const dismissBtn = document.createElement('button');
  dismissBtn.className = 'KalderaShield-phishing-alert-btn';
  dismissBtn.textContent = translate('phishing.page.dismiss', activeLanguage);
  dismissBtn.addEventListener('click', () => {
    banner.classList.remove('show');
    setTimeout(() => banner.remove(), 500);
  });

  banner.appendChild(icon);
  banner.appendChild(info);
  banner.appendChild(dismissBtn);

  root.appendChild(banner);
  setTimeout(() => {
    banner.classList.add('show');
  }, 100);
}

function initializePhishingCheck() {
  safeSendMessage({ action: 'query_credentials', url: window.location.href }, (response) => {
    if (response && response.credentials) {
      const trustedDomains: string[] = [];
      response.credentials.forEach((item: any) => {
        if (item.url) {
          try {
            let cleanUrl = item.url.trim().toLowerCase();
            if (!/^https?:\/\//i.test(cleanUrl)) cleanUrl = 'https://' + cleanUrl;
            const parsed = new URL(cleanUrl);
            const domain = extractRegistrableDomain(parsed.hostname);
            if (domain && !trustedDomains.includes(domain)) {
              trustedDomains.push(domain);
            }
          } catch {}
        }
      });

      const result = checkContentPhishing(window.location.href, trustedDomains);
      if (result && result.isSuspicious) {
        activePhishingThreat = result;
        showInPagePhishingBanner(result);
      }
    }
  });
}

// Keep track of active dropdown
let activeDropdown: HTMLDivElement | null = null;
let activeTargetInput: HTMLInputElement | null = null;
let lastQueryInput: HTMLInputElement | null = null;
let lastQueryTimestamp = 0;
let isProgrammaticAutofill = false;
let passwordReverifyTimer: ReturnType<typeof setTimeout> | null = null;
let pendingPasswordRetryTimer: ReturnType<typeof setTimeout> | null = null;
let lastFilledCredential: {
  username: string;
  password: string;
  timestamp: number;
  formElement: HTMLFormElement | null;
  containerElement: HTMLElement | null;
} | null = null;

function wipeLastFilledCredential() {
  if (lastFilledCredential) {
    lastFilledCredential.username = '';
    lastFilledCredential.password = '';
    lastFilledCredential.timestamp = 0;
    lastFilledCredential.formElement = null;
    lastFilledCredential.containerElement = null;
    lastFilledCredential = null;
  }
}

// Clean active dropdown on click elsewhere (inspecting composedPath & closed shadow host)
document.addEventListener('click', (e) => {
  const path = e.composedPath ? e.composedPath() : [];
  const clickedInsideDropdown =
    (activeDropdown && path.includes(activeDropdown)) ||
    (shadowHost !== null && (path.includes(shadowHost) || e.target === shadowHost));
  if (activeDropdown && !clickedInsideDropdown && e.target !== activeTargetInput) {
    closeDropdown();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeDropdown();
    return;
  }
  if (
    activeDropdown &&
    !isProgrammaticAutofill &&
    (e.target === activeTargetInput || (activeTargetInput && e.composedPath?.().includes(activeTargetInput))) &&
    (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Delete')
  ) {
    closeDropdown();
  }
}, true);

document.addEventListener('input', (e) => {
  if (activeDropdown && !isProgrammaticAutofill && e.target === activeTargetInput) {
    closeDropdown();
  }
}, true);

function closeDropdown() {
  if (activeDropdown) {
    activeDropdown.remove();
    activeDropdown = null;
  }
  activeTargetInput = null;
  window.removeEventListener('scroll', closeDropdown);
  window.removeEventListener('resize', closeDropdown);
}

function showSecurityToast(message: string): void {
  const root = getKalderaShieldShadowRoot();
  const existing = root.querySelector('.KalderaShield-security-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'KalderaShield-security-toast';
  toast.style.cssText = `
    position: fixed !important; top: 20px !important; right: 20px !important; z-index: 2147483647 !important;
    background: #ef4444 !important; color: #ffffff !important; padding: 12px 18px !important; border-radius: 8px !important;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    font-size: 13px !important; font-weight: 600 !important; box-shadow: 0 4px 16px rgba(0,0,0,0.3) !important;
    display: flex !important; align-items: center !important; gap: 8px !important; transition: opacity 0.3s ease !important;
    pointer-events: auto !important;
  `;
  const icon = document.createElement('span');
  icon.textContent = '🛡️';
  const text = document.createElement('span');
  text.textContent = message;
  toast.appendChild(icon);
  toast.appendChild(text);
  root.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

function showInfoToast(message: string): void {
  const root = getKalderaShieldShadowRoot();
  const existing = root.querySelector('.KalderaShield-info-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'KalderaShield-info-toast';
  toast.style.cssText = `
    position: fixed !important; top: 20px !important; right: 20px !important; z-index: 2147483647 !important;
    background: #0e1014 !important; color: #f3f4f6 !important; padding: 10px 15px !important;
    border-radius: 10px !important; border: 1px solid rgba(255, 107, 43, 0.34) !important;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    font-size: 12px !important; font-weight: 600 !important; box-shadow: 0 10px 28px rgba(0,0,0,0.42) !important;
    display: flex !important; align-items: center !important; gap: 8px !important; transition: opacity 0.3s ease !important;
    pointer-events: auto !important;
  `;
  const icon = document.createElement('span');
  icon.textContent = '✓';
  icon.style.color = '#2dd4bf';
  const text = document.createElement('span');
  text.textContent = message;
  toast.appendChild(icon);
  toast.appendChild(text);
  root.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

// Handle messages from background service worker
chrome.runtime.onMessage.addListener((message) => {
  if (message.action === 'fill_inputs') {
    if (activePhishingThreat) {
      showSecurityToast(translate('phishing.autofill.blocked', activeLanguage));
      return;
    }
    const activeEl = document.activeElement as HTMLInputElement | null;
    const target = findBestLoginTarget(activeEl);
    if (target) {
      fillPageCredentials(target, message.username, message.password);
    }
  } else if (message.action === 'fill_totp' && typeof message.code === 'string') {
    if (activePhishingThreat) {
      showSecurityToast(translate('phishing.autofill.blocked', activeLanguage));
      return;
    }
    fillTotpOnPage(document, message.code);
  } else if (message.action === 'fill_card' && message.card && typeof message.card === 'object') {
    if (activePhishingThreat) {
      showSecurityToast(translate('phishing.autofill.blocked', activeLanguage));
      return;
    }
    const setFieldValue = (el: HTMLInputElement | null, val: string) => {
      if (!el || !val) return;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      if (setter) setter.call(el, val);
      else el.value = val;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const card = message.card as Record<string, string>;
    setFieldValue(
      document.querySelector('input[autocomplete="cc-name"], input[name*="cardholder" i], input[name*="ccname" i]'),
      card.cardholderName || '',
    );
    setFieldValue(
      document.querySelector('input[autocomplete="cc-number"], input[name*="cardnumber" i], input[name*="cc-num" i], input[id*="cardnumber" i]'),
      card.cardNumber || '',
    );
    setFieldValue(
      document.querySelector('input[autocomplete="cc-exp"], input[name*="exp" i], input[id*="exp" i]'),
      card.cardExpiry || '',
    );
    setFieldValue(
      document.querySelector('input[autocomplete="cc-csc"], input[name*="cvv" i], input[name*="cvc" i], input[id*="cvv" i]'),
      card.cardCvv || '',
    );
  } else if (message.action === 'KalderaShield_phishing_alert') {
    activePhishingThreat = {
      isSuspicious: true,
      threatType: message.threatType,
      matchedDomain: message.matchedDomain,
      details: message.details
    };
    showInPagePhishingBanner(activePhishingThreat);
  }
});

function getInputLabelText(el: HTMLInputElement): string {
  const parts: string[] = [];
  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel) parts.push(ariaLabel);
  if (el.labels) {
    for (const label of Array.from(el.labels)) {
      if (label.textContent) parts.push(label.textContent);
    }
  } else if (el.id) {
    const escapedId = el.id.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const explicitLabel = document.querySelector(`label[for="${escapedId}"]`);
    if (explicitLabel?.textContent) parts.push(explicitLabel.textContent);
  }
  const wrappingLabel = el.closest('label');
  if (wrappingLabel?.textContent) parts.push(wrappingLabel.textContent);
  return parts.join(' ').toLowerCase();
}

export function isLoginInput(el: HTMLInputElement): boolean {
  if (el.type === 'password') return true;

  if (el.type === 'text' || el.type === 'email') {
    if (isNonUsernameInput(el)) return false;

    const name = (el.name || '').toLowerCase();
    const id = (el.id || '').toLowerCase();
    const placeholder = (el.placeholder || '').toLowerCase();
    const autocomplete = (el.getAttribute('autocomplete') || '').toLowerCase();
    const labelText = getInputLabelText(el);

    if (autocomplete === 'username' || autocomplete === 'email' || autocomplete.includes('username') || autocomplete.includes('email')) {
      return true;
    }

    if (el.type === 'email') return true;

    const loginKeywords = [
      'username', 'login', 'email', 'e-mail', 'identifier', 'loginfmt',
      'userid', 'user_id', 'eposta', 'e-posta', 'kullanici', 'kullanıcı', 'oturum',
    ];
    for (const keyword of loginKeywords) {
      if (
        name.includes(keyword) ||
        id.includes(keyword) ||
        placeholder.includes(keyword) ||
        labelText.includes(keyword)
      ) {
        return true;
      }
    }
  }
  return false;
}

function isElementVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  if (el.hidden || el.getAttribute('aria-hidden') === 'true') return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse' || style.opacity === '0') {
    return false;
  }
  let parent = el.parentElement;
  while (parent) {
    if (parent.hidden) return false;
    const parentStyle = window.getComputedStyle(parent);
    if (parentStyle.display === 'none' || parentStyle.visibility === 'hidden' || parentStyle.visibility === 'collapse' || parentStyle.opacity === '0') {
      return false;
    }
    parent = parent.parentElement;
  }
  return true;
}

export function isFillablePasswordInput(el: HTMLInputElement | null | undefined): el is HTMLInputElement {
  if (!el || el.type !== 'password' || el.disabled || el.readOnly) return false;
  if (!isElementVisible(el)) return false;
  const rect = el.getBoundingClientRect();
  if ((rect.width > 0 || rect.height > 0) && (rect.width < 10 || rect.height < 10)) {
    return false;
  }
  return true;
}

function pickBestPasswordCandidate(
  candidates: HTMLInputElement[],
  refInput: HTMLInputElement,
): HTMLInputElement | null {
  const fillable = candidates.filter((el) => el !== refInput && isFillablePasswordInput(el));
  if (fillable.length === 0) return null;

  const isConfirmLike = (el: HTMLInputElement) => {
    const hint = getPasswordFieldHintText(el);
    return ['confirm', 'repeat', 'retype', 'tekrar', 'onay', 'verify', 'again'].some((kw) => hint.includes(kw));
  };

  const nonConfirm = fillable.filter((el) => !isConfirmLike(el));
  const pool = nonConfirm.length > 0 ? nonConfirm : fillable;

  const following = pool.filter(
    (el) => (refInput.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
  );
  if (following.length > 0) {
    return following[0]!;
  }
  return pool[0]!;
}

export function findAssociatedPasswordInput(usernameInput: HTMLInputElement): HTMLInputElement | null {
  // 1. Same <form>
  const form = usernameInput.form || usernameInput.closest('form');
  if (form) {
    const formPasswords = Array.from(form.querySelectorAll('input[type="password"]')) as HTMLInputElement[];
    const bestInForm = pickBestPasswordCandidate(formPasswords, usernameInput);
    if (bestInForm) return bestInForm;
  }

  // 2. Non-form SPA login cards: walk up up to 6 ancestor containers
  let parent = usernameInput.parentElement;
  let depth = 0;
  while (parent && depth < 6 && parent !== document.body) {
    const localPasswords = Array.from(parent.querySelectorAll('input[type="password"]')) as HTMLInputElement[];
    const bestLocal = pickBestPasswordCandidate(localPasswords, usernameInput);
    if (bestLocal) return bestLocal;
    parent = parent.parentElement;
    depth++;
  }

  // 3. Document-level visible fillable password inputs (preferring following)
  const allPasswords = Array.from(document.querySelectorAll('input[type="password"]')) as HTMLInputElement[];
  return pickBestPasswordCandidate(allPasswords, usernameInput);
}

function findBestLoginTarget(activeEl: HTMLInputElement | null): HTMLInputElement | null {
  if (activeEl && activeEl.tagName === 'INPUT' && isLoginInput(activeEl) && isElementVisible(activeEl) && !activeEl.disabled && !activeEl.readOnly) {
    return activeEl;
  }
  const allInputs = Array.from(document.querySelectorAll('input')) as HTMLInputElement[];
  const visibleLogin = allInputs.filter((el) => isLoginInput(el) && isElementVisible(el) && !el.disabled && !el.readOnly);
  const preferredUser = visibleLogin.find((el) => el.type !== 'password');
  if (preferredUser) return preferredUser;
  const preferredPw = visibleLogin.find((el) => isFillablePasswordInput(el));
  return preferredPw || null;
}

function getFallbackContainer(el: HTMLElement): HTMLElement | null {
  let parent = el.parentElement;
  let depth = 0;
  let best: HTMLElement | null = parent && parent !== document.body ? parent : null;
  while (parent && depth < 5 && parent !== document.body) {
    best = parent;
    if (parent.querySelectorAll('input').length >= 2) {
      return parent;
    }
    parent = parent.parentElement;
    depth++;
  }
  return best;
}

function triggerAutoSubmitIfEnabled(inputElement: HTMLInputElement) {
  chrome.storage?.local?.get(['autoSubmit'], (res) => {
    if (res?.autoSubmit === true) {
      setTimeout(() => {
        const form = inputElement.form || inputElement.closest('form');
        if (form) {
          const submitBtn = form.querySelector('input[type="submit"], button[type="submit"]');
          if (submitBtn) {
            (submitBtn as HTMLElement).click();
          } else {
            form.submit();
          }
        } else {
          const parent = inputElement.closest('div');
          if (parent) {
            const buttons = parent.querySelectorAll('button, input[type="button"]');
            for (const btn of Array.from(buttons)) {
              const text = btn.textContent?.toLowerCase() || '';
              if (text.includes('login') || text.includes('giriş') || text.includes('next') || text.includes('ileri') || text.includes('sign')) {
                (btn as HTMLElement).click();
                break;
              }
            }
          }
        }
      }, 250);
    }
  });
}

export function checkAndAutofillPendingPassword() {
  if (!lastFilledCredential) return;
  if (Date.now() - lastFilledCredential.timestamp > 15000) {
    wipeLastFilledCredential();
    return;
  }

  // P1-7b: Only refill password inputs that belong to the same <form> (or same
  // SPA login card container when there is no <form>). This prevents a malicious
  // page from injecting a hidden password input elsewhere to exfiltrate the password.
  const originalForm = lastFilledCredential.formElement || null;
  const originalContainer = lastFilledCredential.containerElement || null;
  const passwordInputs = Array.from(document.querySelectorAll('input[type="password"]')) as HTMLInputElement[];

  for (const passInput of passwordInputs) {
    if (!passInput || passInput.value || !isFillablePasswordInput(passInput)) continue;

    if (originalForm && originalForm.isConnected) {
      if (passInput.form !== originalForm && !originalForm.contains(passInput)) {
        continue;
      }
    } else if (!originalForm && originalContainer && originalContainer.isConnected) {
      if (!originalContainer.contains(passInput)) {
        continue;
      }
    }

    setInputValueSafely(passInput, lastFilledCredential.password);
    wipeLastFilledCredential();
    triggerAutoSubmitIfEnabled(passInput);
    break;
  }
}

const trackedInputBadges = new Map<HTMLInputElement, HTMLButtonElement>();
let badgeResizeObserver: ResizeObserver | null = null;
let badgeListenersBound = false;
let badgeRepositionRaf: number | null = null;

function getBadgeResizeObserver(): ResizeObserver | null {
  if (typeof ResizeObserver === 'undefined') return null;
  if (!badgeResizeObserver) {
    badgeResizeObserver = new ResizeObserver(() => {
      scheduleBadgeReposition();
    });
  }
  return badgeResizeObserver;
}

export function computeBadgePosition(input: HTMLInputElement): { visible: boolean; top: number; left: number } {
  if (!input.isConnected || input.disabled || input.readOnly || !isElementVisible(input)) {
    return { visible: false, top: 0, left: 0 };
  }

  const rect = input.getBoundingClientRect();
  const hasLayoutBox = rect.width > 0 || rect.height > 0;
  if (!hasLayoutBox) {
    // Environments without layout engine (e.g. jsdom) still keep badges clickable
    return { visible: true, top: 0, left: 0 };
  }

  if (rect.width < 88 || rect.height < 18) {
    return { visible: false, top: 0, left: 0 };
  }
  if (
    rect.bottom <= 4 ||
    rect.top >= window.innerHeight - 4 ||
    rect.right <= 4 ||
    rect.left >= window.innerWidth - 4
  ) {
    return { visible: false, top: 0, left: 0 };
  }

  // Hide if clipped out of view by a scrollable / overflow-hidden ancestor
  const midY = rect.top + rect.height / 2;
  let ancestor = input.parentElement;
  while (ancestor && ancestor !== document.body && ancestor !== document.documentElement) {
    const ancestorStyle = window.getComputedStyle(ancestor);
    const clipsX = ['hidden', 'clip', 'scroll', 'auto'].includes(ancestorStyle.overflowX || ancestorStyle.overflow);
    const clipsY = ['hidden', 'clip', 'scroll', 'auto'].includes(ancestorStyle.overflowY || ancestorStyle.overflow);
    if (clipsX || clipsY) {
      const aRect = ancestor.getBoundingClientRect();
      if (aRect.width > 0 || aRect.height > 0) {
        if (clipsY && (midY < aRect.top || midY > aRect.bottom)) {
          return { visible: false, top: 0, left: 0 };
        }
        if (clipsX && (rect.right - BADGE_SIZE_PX < aRect.left || rect.right > aRect.right + 4)) {
          return { visible: false, top: 0, left: 0 };
        }
      }
    }
    ancestor = ancestor.parentElement;
  }

  // Avoid colliding with built-in right-side icons (e.g. password eye toggle / clear button)
  let minControlLeft: number | null = null;
  const wrappersToInspect: HTMLElement[] = [];
  if (input.parentElement) {
    wrappersToInspect.push(input.parentElement);
    const grandParent = input.parentElement.parentElement;
    if (grandParent && grandParent !== document.body) {
      const gpRect = grandParent.getBoundingClientRect();
      if (gpRect.height > 0 && gpRect.height <= rect.height + 24) {
        wrappersToInspect.push(grandParent);
      }
    }
  }

  for (const wrapper of wrappersToInspect) {
    const controls = wrapper.querySelectorAll('button, [role="button"], svg, i, a, span');
    for (const ctrl of Array.from(controls)) {
      if (ctrl === input || ctrl.contains(input)) continue;
      const ctrlEl = ctrl as HTMLElement;
      const ctrlRect = ctrlEl.getBoundingClientRect();
      if (ctrlRect.width <= 0 || ctrlRect.height <= 0) continue;
      if (ctrlRect.width > 52 || ctrlRect.height > rect.height + 8) continue;

      const overlapsVertically = ctrlRect.bottom > rect.top && ctrlRect.top < rect.bottom;
      const nearRightEdge = ctrlRect.left >= rect.right - 64 && ctrlRect.left <= rect.right + 12;
      if (!overlapsVertically || !nearRightEdge) continue;
      if (!isElementVisible(ctrlEl)) continue;

      if (minControlLeft === null || ctrlRect.left < minControlLeft) {
        minControlLeft = ctrlRect.left;
      }
    }
  }

  let left = rect.right - BADGE_SIZE_PX - 8;
  if (minControlLeft !== null) {
    left = Math.min(left, minControlLeft - BADGE_SIZE_PX - 6);
  } else {
    const paddingRight = parseFloat(window.getComputedStyle(input).paddingRight || '0') || 0;
    if (paddingRight >= 40) {
      left = rect.right - BADGE_SIZE_PX - 38;
    }
  }

  // Never cover the left half / label area of the input field
  const minSafeLeft = rect.left + Math.min(rect.width - 30, Math.max(44, rect.width * 0.55));
  left = Math.max(minSafeLeft, left);
  const top = rect.top + (rect.height - BADGE_SIZE_PX) / 2;

  return { visible: true, top: Math.round(top), left: Math.round(left) };
}

function repositionAllBadges(): void {
  badgeRepositionRaf = null;
  const layer = badgeLayerRef;
  if (!layer || !layer.isConnected) {
    if (trackedInputBadges.size > 0) {
      const nextLayer = getBadgeLayer();
      for (const badge of trackedInputBadges.values()) {
        if (!badge.isConnected) nextLayer.appendChild(badge);
      }
    }
  }

  const ro = getBadgeResizeObserver();
  for (const [input, badge] of Array.from(trackedInputBadges.entries())) {
    if (!input.isConnected || !isLoginInput(input)) {
      badge.remove();
      trackedInputBadges.delete(input);
      ro?.unobserve(input);
      continue;
    }

    const pos = computeBadgePosition(input);
    if (!pos.visible) {
      badge.style.setProperty('display', 'none', 'important');
    } else {
      badge.style.setProperty('display', 'inline-flex', 'important');
      badge.style.setProperty('top', `${pos.top}px`, 'important');
      badge.style.setProperty('left', `${pos.left}px`, 'important');
    }
  }
}

function scheduleBadgeReposition(): void {
  if (badgeRepositionRaf !== null) return;
  if (typeof requestAnimationFrame === 'function') {
    badgeRepositionRaf = requestAnimationFrame(repositionAllBadges);
  } else {
    repositionAllBadges();
  }
}

function ensureBadgeListenersBound(): void {
  if (badgeListenersBound) return;
  badgeListenersBound = true;
  window.addEventListener('scroll', scheduleBadgeReposition, { capture: true, passive: true });
  window.addEventListener('resize', scheduleBadgeReposition, { passive: true });
}

function requestCredentialsAndShowDropdown(input: HTMLInputElement, force = false): void {
  const now = Date.now();
  if (!force && lastQueryInput === input && now - lastQueryTimestamp < 180) {
    return;
  }
  lastQueryInput = input;
  lastQueryTimestamp = now;

  safeSendMessage(
    { action: 'query_credentials', url: window.location.href },
    (response) => {
      showDropdown(input, response);
    },
  );
}

// Scan inputs and render strictly isolated shield badges inside closed Shadow DOM
function scanAndInject() {
  if (typeof document === 'undefined' || !document.body) return;
  ensureBadgeListenersBound();
  const layer = getBadgeLayer();
  const ro = getBadgeResizeObserver();

  const inputs = document.querySelectorAll('input');
  inputs.forEach((inputEl) => {
    const input = inputEl as HTMLInputElement;
    if (
      input.getAttribute('data-kalderashield-ignore') === 'true' ||
      input.closest('[data-kalderashield-ignore="true"]')
    ) {
      return;
    }
    if (!isLoginInput(input)) return;

    // Avoid double injection
    if (trackedInputBadges.has(input)) return;
    if (input.getAttribute('data-KalderaShield-injected') === 'true') return;
    input.setAttribute('data-KalderaShield-injected', 'true');

    const iconBtn = document.createElement('button');
    iconBtn.className = 'KalderaShield-icon-btn';
    iconBtn.dataset.targetId = input.id || '';
    iconBtn.dataset.targetName = input.name || '';
    // A shield mark rather than a letter: the old single "A" initial read as a
    // leftover from the previous name and looked like a stray character in the
    // password field rather than a control.
    iconBtn.innerHTML =
      '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" ' +
      'stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>' +
      '<path d="m9 12 2 2 4-4"/></svg>';
    iconBtn.type = 'button';
    iconBtn.title = 'KalderaShield Auto-fill';
    iconBtn.setAttribute('aria-label', 'KalderaShield Auto-fill');

    iconBtn.addEventListener('mousedown', (e) => {
      e.preventDefault();
    });

    iconBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();

      if (activeDropdown && activeTargetInput === input) {
        closeDropdown();
        return;
      }

      requestCredentialsAndShowDropdown(input, true);
    });

    input.addEventListener('focus', () => {
      requestCredentialsAndShowDropdown(input);
    });

    input.addEventListener('click', (e) => {
      e.stopPropagation();
      requestCredentialsAndShowDropdown(input);
    });

    layer.appendChild(iconBtn);
    trackedInputBadges.set(input, iconBtn);
    ro?.observe(input);
  });

  repositionAllBadges();
  checkAndAutofillPendingPassword();
}

let extensionClipboardTimer: ReturnType<typeof setTimeout> | null = null;

function copyToClipboardWithAutoClear(text: string, timeoutMs = 30000): void {
  if (extensionClipboardTimer) {
    clearTimeout(extensionClipboardTimer);
    extensionClipboardTimer = null;
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      extensionClipboardTimer = setTimeout(() => {
        if (navigator.clipboard && navigator.clipboard.readText) {
          navigator.clipboard.readText().then((current) => {
            if (current === text) {
              navigator.clipboard.writeText('').catch(() => {});
            }
          }).catch(() => {
            // Security fix D1: Do NOT wipe clipboard if reading fails (preserves user's other data)
          });
        }
      }, timeoutMs);
    }).catch(() => {});
  }
}

export function setInputValueSafely(el: HTMLInputElement, val: string): void {
  const prevValue = el.value;
  isProgrammaticAutofill = true;
  try {
    // Security fix D2: Call native HTMLInputElement.prototype value setter to protect against prototype tampering
    const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (nativeSetter) {
      nativeSetter.call(el, val);
    } else {
      el.value = val;
    }

    // Sync React 16+ internal _valueTracker so controlled inputs register the new value
    const tracker = (el as unknown as { _valueTracker?: { setValue: (v: string) => void } })._valueTracker;
    if (tracker && typeof tracker.setValue === 'function') {
      tracker.setValue(prevValue === val ? '' : prevValue);
    }

    try {
      el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: val }));
    } catch {
      el.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    }
    el.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
  } finally {
    isProgrammaticAutofill = false;
  }
}

function getPasswordFieldHintText(el: HTMLInputElement): string {
  return `${el.name || ''} ${el.id || ''} ${el.getAttribute('placeholder') || ''} ${el.getAttribute('aria-label') || ''}`.toLowerCase();
}

export function isCurrentPasswordField(el: HTMLInputElement): boolean {
  const autocomplete = (el.getAttribute('autocomplete') || '').toLowerCase().trim();
  if (autocomplete === 'current-password') return true;
  if (autocomplete === 'new-password') return false;

  const hint = getPasswordFieldHintText(el);
  const currentKeywords = ['current', 'old', 'existing', 'mevcut', 'eski', 'suanki', 'şuanki'];
  const newKeywords = ['new', 'confirm', 'repeat', 'retype', 'verify', 'again', 'yeni', 'tekrar', 'onay'];
  const hasCurrent = currentKeywords.some((kw) => hint.includes(kw));
  const hasNew = newKeywords.some((kw) => hint.includes(kw));
  return hasCurrent && !hasNew;
}

export function isNewOrConfirmPasswordField(el: HTMLInputElement): boolean {
  const autocomplete = (el.getAttribute('autocomplete') || '').toLowerCase().trim();
  if (autocomplete === 'new-password') return true;
  if (autocomplete === 'current-password') return false;

  const hint = getPasswordFieldHintText(el);
  const newKeywords = ['new', 'confirm', 'repeat', 'retype', 'verify', 'again', 'yeni', 'tekrar', 'onay', 'dogrula', 'doğrula'];
  return newKeywords.some((kw) => hint.includes(kw));
}

export function findFillableNewPasswordTargets(targetInput: HTMLInputElement): HTMLInputElement[] {
  const targets: HTMLInputElement[] = [];
  if (targetInput.type === 'password' && !targetInput.disabled && !targetInput.readOnly) {
    targets.push(targetInput);
  }

  const scope = targetInput.form || targetInput.closest('form') || targetInput.parentElement?.parentElement;
  if (!scope) return targets;

  const otherPasswords = Array.from(scope.querySelectorAll('input[type="password"]')) as HTMLInputElement[];
  for (const pwEl of otherPasswords) {
    if (pwEl === targetInput || pwEl.disabled || pwEl.readOnly) continue;
    if (!isElementVisible(pwEl)) continue;
    if (isCurrentPasswordField(pwEl)) continue;

    // On change-password forms without explicit autocomplete/name hints, avoid overwriting
    // an already-filled preceding password field (typically the user's current password).
    const precedesTarget = (pwEl.compareDocumentPosition(targetInput) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    if (precedesTarget && pwEl.value.length > 0 && !isNewOrConfirmPasswordField(pwEl)) {
      continue;
    }

    targets.push(pwEl);
  }

  return targets;
}

function renderPasswordPreviewContent(container: HTMLElement, password: string, isRevealed: boolean): void {
  container.textContent = '';
  if (!isRevealed) {
    const masked = document.createElement('span');
    masked.className = 'KalderaShield-char-masked';
    masked.textContent = '•'.repeat(password.length);
    container.appendChild(masked);
    return;
  }

  for (const ch of password) {
    const span = document.createElement('span');
    if (/[0-9]/.test(ch)) {
      span.className = 'KalderaShield-char-digit';
    } else if (/[a-zA-Z]/.test(ch)) {
      span.className = 'KalderaShield-char-letter';
    } else {
      span.className = 'KalderaShield-char-symbol';
    }
    span.textContent = ch;
    container.appendChild(span);
  }
}

function showDropdown(targetInput: HTMLInputElement, response: any) {
  closeDropdown();
  activeTargetInput = targetInput;

  const rect = targetInput.getBoundingClientRect();
  const dropdown = document.createElement('div');
  dropdown.className = 'KalderaShield-dropdown';
  dropdown.style.pointerEvents = 'auto';
  dropdown.addEventListener('click', (e) => e.stopPropagation());

  // Set viewport-anchored floating styles with horizontal clamping
  const width = Math.max(296, Math.min(360, rect.width || 296));
  const clampedLeft = Math.max(8, Math.min(rect.left, Math.max(8, window.innerWidth - width - 8)));
  dropdown.style.position = 'fixed';
  dropdown.style.left = `${Math.round(clampedLeft)}px`;
  dropdown.style.top = `${Math.round(rect.bottom + 6)}px`;
  dropdown.style.width = `${Math.round(width)}px`;

  window.addEventListener('scroll', closeDropdown, { passive: true });
  window.addEventListener('resize', closeDropdown, { passive: true });

  const createDropdownSvg = (kind: 'lock' | 'key' | 'alert' | 'chevron' | 'shield' | 'eye' | 'eye-off') => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const add = (tag: string, attrs: Record<string, string>) => {
      const el = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      svg.appendChild(el);
    };
    if (kind === 'lock') {
      add('rect', { width: '18', height: '11', x: '3', y: '11', rx: '2', ry: '2' });
      add('path', { d: 'M7 11V7a5 5 0 0 1 10 0v4' });
    } else if (kind === 'key') {
      add('path', { d: 'm15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4' });
      add('path', { d: 'm21 2-9.6 9.6' });
      add('circle', { cx: '7.5', cy: '15.5', r: '5.5' });
    } else if (kind === 'alert') {
      add('path', { d: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z' });
      add('path', { d: 'M12 9v4' });
      add('path', { d: 'M12 17h.01' });
    } else if (kind === 'shield') {
      add('path', { d: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z' });
      add('path', { d: 'm9 12 2 2 4-4' });
    } else if (kind === 'eye') {
      add('path', { d: 'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0' });
      add('circle', { cx: '12', cy: '12', r: '3' });
    } else if (kind === 'eye-off') {
      add('path', { d: 'M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49' });
      add('path', { d: 'M14.084 14.158a3 3 0 0 1-4.242-4.242' });
      add('path', { d: 'M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143' });
      add('path', { d: 'm2 2 20 20' });
    } else {
      add('path', { d: 'm9 18 6-6-6-6' });
    }
    return svg;
  };

  // Caldera Forge branded popover header
  const dropdownHeader = document.createElement('div');
  dropdownHeader.className = 'KalderaShield-dropdown-header';
  const brandWrap = document.createElement('div');
  brandWrap.className = 'KalderaShield-dropdown-brand';
  const brandIcon = document.createElement('span');
  brandIcon.className = 'KalderaShield-dropdown-brand-icon';
  brandIcon.appendChild(createDropdownSvg('shield'));
  const brandName = document.createElement('span');
  brandName.className = 'KalderaShield-dropdown-brand-name';
  brandName.textContent = 'KalderaShield';
  brandWrap.append(brandIcon, brandName);

  const domainPill = document.createElement('span');
  domainPill.className = 'KalderaShield-dropdown-pill';
  const pillDot = document.createElement('span');
  pillDot.className = 'KalderaShield-dropdown-pill-dot';
  const pillText = document.createElement('span');
  pillText.textContent = 'LOCAL · E2EE';
  domainPill.append(pillDot, pillText);

  dropdownHeader.append(brandWrap, domainPill);
  dropdown.appendChild(dropdownHeader);

  if (activePhishingThreat) {
    const warningMsg = document.createElement('div');
    warningMsg.className = 'KalderaShield-dropdown-locked';
    const badge = document.createElement('span');
    badge.className = 'KalderaShield-dropdown-badge KalderaShield-dropdown-badge-warn';
    badge.appendChild(createDropdownSvg('alert'));
    const copy = document.createElement('div');
    copy.className = 'KalderaShield-dropdown-copy';
    const title = document.createElement('span');
    title.className = 'KalderaShield-dropdown-locked-title';
    title.style.color = '#f6b0b0';
    title.textContent = translate('phishing.autofill.blocked', activeLanguage);
    copy.appendChild(title);
    warningMsg.append(badge, copy);
    dropdown.appendChild(warningMsg);
  } else if (!response || response.locked) {
    const lockedMsg = document.createElement('div');
    lockedMsg.className = 'KalderaShield-dropdown-locked KalderaShield-dropdown-locked-clickable';
    const badge = document.createElement('span');
    badge.className = 'KalderaShield-dropdown-badge';
    badge.appendChild(createDropdownSvg('lock'));
    const copy = document.createElement('div');
    copy.className = 'KalderaShield-dropdown-copy';
    const title = document.createElement('span');
    title.className = 'KalderaShield-dropdown-locked-title';
    title.textContent = translate('locked.title', activeLanguage);
    const sub = document.createElement('span');
    sub.className = 'KalderaShield-dropdown-locked-sub';
    sub.textContent = translate('btn.openApp', activeLanguage);
    copy.append(title, sub);
    const chevron = createDropdownSvg('chevron');
    chevron.setAttribute('class', 'KalderaShield-gen-trigger-chevron');
    lockedMsg.append(badge, copy, chevron);
    lockedMsg.addEventListener('click', (e) => {
      e.stopPropagation();
      safeSendMessage({ action: 'focus_window' });
      closeDropdown();
    });
    dropdown.appendChild(lockedMsg);
  } else {
    const credentials = response.credentials || [];
    if (credentials.length > 0) {
      credentials.forEach((item: any) => {
        const option = document.createElement('div');
        option.className = 'KalderaShield-dropdown-item';

        const avatar = document.createElement('span');
        avatar.className = 'KalderaShield-dropdown-badge';
        const initial = String(item.title || item.username || '?').trim().charAt(0).toUpperCase() || '?';
        avatar.textContent = initial;
        option.appendChild(avatar);

        const copy = document.createElement('div');
        copy.className = 'KalderaShield-dropdown-copy';

        const title = document.createElement('span');
        title.className = 'KalderaShield-dropdown-title';
        title.textContent = item.title;
        copy.appendChild(title);

        const user = document.createElement('span');
        user.className = 'KalderaShield-dropdown-user';
        user.textContent = item.username || '—';
        copy.appendChild(user);

        option.appendChild(copy);

        const itemChevron = createDropdownSvg('chevron');
        itemChevron.setAttribute('class', 'KalderaShield-gen-trigger-chevron');
        option.appendChild(itemChevron);

        option.addEventListener('click', (e) => {
          e.stopPropagation();
          fillPageCredentials(targetInput, item.username, item.password || '');
          closeDropdown();
        });

        dropdown.appendChild(option);
      });
    } else {
      const emptyMsg = document.createElement('div');
      emptyMsg.className = 'KalderaShield-dropdown-locked';
      const copy = document.createElement('div');
      copy.className = 'KalderaShield-dropdown-copy';
      const sub = document.createElement('span');
      sub.className = 'KalderaShield-dropdown-locked-sub';
      sub.textContent = translate('no.matching', activeLanguage);
      copy.appendChild(sub);
      emptyMsg.appendChild(copy);
      dropdown.appendChild(emptyMsg);
    }
  }

  // Enjekte edilen "Güvenli Şifre Üret" Butonu ve Görünür Önizleme Paneli
  const genDivider = document.createElement('div');
  genDivider.className = 'KalderaShield-dropdown-divider';
  dropdown.appendChild(genDivider);

  const genOption = document.createElement('div');
  genOption.className = 'KalderaShield-gen-trigger';

  const genBadge = document.createElement('span');
  genBadge.className = 'KalderaShield-dropdown-badge';
  genBadge.appendChild(createDropdownSvg('key'));

  const genTitle = document.createElement('span');
  genTitle.className = 'KalderaShield-gen-trigger-label';
  const rawGenerateText = translate('section.generate', activeLanguage);
  genTitle.textContent = rawGenerateText.replace(/^[^\p{L}\p{N}]+/u, '').trim() || rawGenerateText;

  const genChevron = createDropdownSvg('chevron');
  genChevron.setAttribute('class', 'KalderaShield-gen-trigger-chevron');

  genOption.append(genBadge, genTitle, genChevron);

  let genPanel: HTMLDivElement | null = null;
  let currentGeneratedLength = 20;
  let currentGeneratedPassword = '';
  let isPreviewRevealed = true;

  const openInlineGeneratorPanel = () => {
    if (genPanel) return;

    currentGeneratedPassword = generateSecurePassword(currentGeneratedLength);
    isPreviewRevealed = true;

    genPanel = document.createElement('div');
    genPanel.className = 'KalderaShield-gen-panel';

    const header = document.createElement('div');
    header.className = 'KalderaShield-gen-header';

    const label = document.createElement('span');
    label.className = 'KalderaShield-gen-label';
    label.textContent = translate('generator.previewLabel', activeLanguage);

    const lengthsWrap = document.createElement('div');
    lengthsWrap.className = 'KalderaShield-gen-lengths';
    lengthsWrap.setAttribute('aria-label', translate('generator.lengthLabel', activeLanguage));

    const previewBox = document.createElement('div');
    previewBox.className = 'KalderaShield-gen-preview';
    previewBox.setAttribute('data-testid', 'generated-password-preview');

    const updatePreview = () => {
      renderPasswordPreviewContent(previewBox, currentGeneratedPassword, isPreviewRevealed);
      previewBox.setAttribute('data-revealed', isPreviewRevealed ? 'true' : 'false');
    };

    const lengthOptions = [16, 20, 24];
    const lengthButtons: HTMLButtonElement[] = [];
    for (const len of lengthOptions) {
      const lenBtn = document.createElement('button');
      lenBtn.type = 'button';
      lenBtn.className = `KalderaShield-gen-len-btn${len === currentGeneratedLength ? ' active' : ''}`;
      lenBtn.textContent = String(len);
      lenBtn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        currentGeneratedLength = len;
        currentGeneratedPassword = generateSecurePassword(currentGeneratedLength);
        lengthButtons.forEach((b) => b.classList.toggle('active', b === lenBtn));
        updatePreview();
      });
      lengthButtons.push(lenBtn);
      lengthsWrap.appendChild(lenBtn);
    }

    header.appendChild(label);
    header.appendChild(lengthsWrap);

    const previewRow = document.createElement('div');
    previewRow.className = 'KalderaShield-gen-preview-row';

    const eyeBtn = document.createElement('button');
    eyeBtn.type = 'button';
    eyeBtn.className = 'KalderaShield-gen-eye-btn';
    const syncEyeBtn = () => {
      const toggleLabel = translate(isPreviewRevealed ? 'generator.hideBtn' : 'generator.showBtn', activeLanguage);
      eyeBtn.textContent = '';
      eyeBtn.appendChild(createDropdownSvg(isPreviewRevealed ? 'eye-off' : 'eye'));
      eyeBtn.title = toggleLabel;
      eyeBtn.setAttribute('aria-label', toggleLabel);
    };
    syncEyeBtn();

    eyeBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      isPreviewRevealed = !isPreviewRevealed;
      syncEyeBtn();
      updatePreview();
    });

    previewRow.appendChild(previewBox);
    previewRow.appendChild(eyeBtn);

    const actions = document.createElement('div');
    actions.className = 'KalderaShield-gen-actions';

    const regenBtn = document.createElement('button');
    regenBtn.type = 'button';
    regenBtn.className = 'KalderaShield-gen-btn KalderaShield-gen-btn-secondary';
    regenBtn.textContent = `↻ ${translate('generator.regenerateBtn', activeLanguage)}`;
    regenBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      currentGeneratedPassword = generateSecurePassword(currentGeneratedLength);
      updatePreview();
    });

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'KalderaShield-gen-btn KalderaShield-gen-btn-secondary';
    const defaultCopyLabel = translate('generator.copyBtn', activeLanguage);
    copyBtn.textContent = defaultCopyLabel;
    copyBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      copyToClipboardWithAutoClear(currentGeneratedPassword, 30000);
      copyBtn.textContent = translate('copied.feedback', activeLanguage);
      setTimeout(() => {
        copyBtn.textContent = defaultCopyLabel;
      }, 1500);
    });

    const useBtn = document.createElement('button');
    useBtn.type = 'button';
    useBtn.className = 'KalderaShield-gen-btn KalderaShield-gen-btn-primary';
    useBtn.textContent = translate('generator.useBtn', activeLanguage);
    useBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const targets = findFillableNewPasswordTargets(targetInput);
      if (targets.length === 0) {
        setInputValueSafely(targetInput, currentGeneratedPassword);
      } else {
        for (const el of targets) {
          setInputValueSafely(el, currentGeneratedPassword);
        }
      }

      copyToClipboardWithAutoClear(currentGeneratedPassword, 30000);
      updateDraftCredential(targetInput);
      closeDropdown();
      showInfoToast(translate('generator.filledFeedback', activeLanguage));
    });

    actions.appendChild(regenBtn);
    actions.appendChild(copyBtn);
    actions.appendChild(useBtn);

    genPanel.appendChild(header);
    genPanel.appendChild(previewRow);
    genPanel.appendChild(actions);

    updatePreview();
    genOption.style.setProperty('display', 'none', 'important');
    dropdown.appendChild(genPanel);
  };

  genOption.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    openInlineGeneratorPanel();
  });

  dropdown.appendChild(genOption);

  const root = getKalderaShieldShadowRoot();
  root.appendChild(dropdown);
  activeDropdown = dropdown;

  // Flip dropdown above input if there is not enough viewport space below
  const dropRect = dropdown.getBoundingClientRect();
  const dropHeight = dropRect.height > 0 ? dropRect.height : 260;
  if (
    rect.height > 0 &&
    rect.bottom + 6 + dropHeight > window.innerHeight - 8 &&
    rect.top > dropHeight + 14
  ) {
    dropdown.style.top = `${Math.max(8, Math.round(rect.top - dropHeight - 6))}px`;
  }
}

// Find login/password form fields and fill them
export function fillPageCredentials(activeInput: HTMLInputElement, username: string, password: string) {
  if (activePhishingThreat) {
    showSecurityToast(translate('phishing.autofill.blocked', activeLanguage));
    return;
  }

  if (passwordReverifyTimer) {
    clearTimeout(passwordReverifyTimer);
    passwordReverifyTimer = null;
  }
  if (pendingPasswordRetryTimer) {
    clearTimeout(pendingPasswordRetryTimer);
    pendingPasswordRetryTimer = null;
  }

  // P1-7b: Track the form element (or SPA container when no <form> exists) for refill containment
  const formElement = activeInput?.form || activeInput?.closest?.('form') || (document.activeElement as HTMLInputElement | null)?.form || null;
  const containerElement = formElement ? null : getFallbackContainer(activeInput);
  if (username && username.trim()) {
    lastAutofilledUsername = username.trim();
  }
  lastFilledCredential = { username, password, timestamp: Date.now(), formElement, containerElement };

  const fillInput = setInputValueSafely;

  if (activeInput.type === 'password') {
    fillInput(activeInput, password);

    const usernameInput = findAssociatedUsernameInput(activeInput);
    if (usernameInput) {
      fillInput(usernameInput, username);
    }

    if (password) {
      let pendingPw = password;
      passwordReverifyTimer = setTimeout(() => {
        passwordReverifyTimer = null;
        if (activeInput.isConnected && !activeInput.value && isFillablePasswordInput(activeInput)) {
          setInputValueSafely(activeInput, pendingPw);
        }
        pendingPw = '';
      }, 120);
    }

    wipeLastFilledCredential();
    triggerAutoSubmitIfEnabled(activeInput);
  } else {
    fillInput(activeInput, username);

    const passwordInput = findAssociatedPasswordInput(activeInput);
    if (passwordInput) {
      fillInput(passwordInput, password);
      if (password) {
        let pendingPw = password;
        passwordReverifyTimer = setTimeout(() => {
          passwordReverifyTimer = null;
          if (passwordInput.isConnected && !passwordInput.value && isFillablePasswordInput(passwordInput)) {
            setInputValueSafely(passwordInput, pendingPw);
          }
          pendingPw = '';
        }, 120);
      }
      wipeLastFilledCredential();
      triggerAutoSubmitIfEnabled(passwordInput);
    } else {
      // Two-step or dynamically mounted password input: keep credential briefly for refill
      pendingPasswordRetryTimer = setTimeout(() => {
        pendingPasswordRetryTimer = null;
        checkAndAutofillPendingPassword();
      }, 250);
      triggerAutoSubmitIfEnabled(activeInput);
    }
  }
}

function secureRandomIndex(maxExclusive: number): number {
  if (!Number.isSafeInteger(maxExclusive) || maxExclusive <= 0) {
    throw new Error('Invalid secure random range');
  }

  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const sample = new Uint32Array(1);
  do {
    crypto.getRandomValues(sample);
  } while (sample[0]! >= limit);

  return sample[0]! % maxExclusive;
}

function chooseSecureChar(charset: string): string {
  return charset[secureRandomIndex(charset.length)]!;
}

function secureShuffle(chars: string[]): string[] {
  for (let index = chars.length - 1; index > 0; index--) {
    const swapIndex = secureRandomIndex(index + 1);
    [chars[index], chars[swapIndex]] = [chars[swapIndex]!, chars[index]!];
  }
  return chars;
}

// Cryptographically secure password generator
export function generateSecurePassword(length = 16): string {
  const safeLength = Math.max(4, Math.floor(length));
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const numbers = '0123456789';
  const symbols = '!@#$%^&*()-_=+[]{}|;:,.<>?';
  const allChars = lowercase + uppercase + numbers + symbols;

  const passwordChars = [
    chooseSecureChar(lowercase),
    chooseSecureChar(uppercase),
    chooseSecureChar(numbers),
    chooseSecureChar(symbols),
  ];

  for (let index = passwordChars.length; index < safeLength; index++) {
    passwordChars.push(chooseSecureChar(allChars));
  }

  return secureShuffle(passwordChars).join('');
}

export interface CapturedCredentialPayload {
  title?: string;
  username?: string;
  password?: string;
  url?: string;
  category?: string;
}

export interface VaultQueryCredential {
  id?: string;
  title?: string;
  username?: string;
  password?: string;
  url?: string;
  category?: string;
  favorite?: boolean;
}

export type PendingCredentialClassification =
  | { action: 'none' }
  | { action: 'save' }
  | { action: 'update'; target: VaultQueryCredential; candidates: VaultQueryCredential[] };

export function classifyPendingCredential(
  cred: CapturedCredentialPayload,
  matchingList: VaultQueryCredential[],
  preferredUsername?: string,
): PendingCredentialClassification {
  const credPass = cred.password || '';
  if (!credPass) {
    return { action: 'none' };
  }

  const credUser = (cred.username || '').trim().toLowerCase();

  // 1. Exact credential match already exists in vault -> nothing to prompt
  const exactMatch = matchingList.some((item) => {
    const itemUser = (item.username || '').trim().toLowerCase();
    const samePass = Boolean(item.password && item.password === credPass);
    if (!samePass) return false;
    if (credUser) {
      return itemUser === credUser;
    }
    return true;
  });

  if (exactMatch) {
    return { action: 'none' };
  }

  // 2. Check if an existing updatable vault entry matches and has a different password
  const updatable = matchingList.filter((item) => Boolean(item.id && item.id.trim()));
  if (updatable.length > 0) {
    if (credUser) {
      const sameUserDiffPass = updatable.filter((item) => {
        const itemUser = (item.username || '').trim().toLowerCase();
        return itemUser === credUser && item.password !== credPass;
      });
      if (sameUserDiffPass.length > 0) {
        return {
          action: 'update',
          target: sameUserDiffPass[0]!,
          candidates: sameUserDiffPass,
        };
      }
    } else {
      // Change-password / reset-password pages often omit the username field while logged in
      const diffPassCandidates = updatable.filter((item) => item.password !== credPass);
      if (diffPassCandidates.length > 0) {
        const normalizedPreferred = (preferredUsername || '').trim().toLowerCase();
        const preferred = normalizedPreferred
          ? diffPassCandidates.find((item) => (item.username || '').trim().toLowerCase() === normalizedPreferred)
          : undefined;
        return {
          action: 'update',
          target: preferred || diffPassCandidates[0]!,
          candidates: diffPassCandidates,
        };
      }
    }
  }

  return { action: 'save' };
}

function dismissBannerElement(banner: HTMLElement): void {
  banner.classList.remove('show');
  setTimeout(() => banner.remove(), 400);
}

// Show premium glassmorphic top prompt banner inside isolated Shadow DOM (Save or Update mode)
function showSavePromptBanner(
  cred: CapturedCredentialPayload,
  classification: PendingCredentialClassification = { action: 'save' },
) {
  const root = getKalderaShieldShadowRoot();
  if (root.querySelector('.KalderaShield-banner')) return;

  const isUpdateMode = classification.action === 'update';
  let selectedTarget: VaultQueryCredential | null = isUpdateMode ? classification.target : null;

  const banner = document.createElement('div');
  banner.className = isUpdateMode ? 'KalderaShield-banner KalderaShield-banner-update' : 'KalderaShield-banner';
  banner.style.pointerEvents = 'auto';

  const info = document.createElement('div');
  info.className = 'KalderaShield-banner-info';

  const logo = document.createElement('div');
  logo.className = 'KalderaShield-banner-logo';
  logo.innerHTML =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" ' +
    'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>' +
    '<path d="m9 12 2 2 4-4"/></svg>';

  const text = document.createElement('div');
  text.className = 'KalderaShield-banner-text';

  const title = document.createElement('span');
  title.className = 'KalderaShield-banner-title';
  title.textContent = translate(isUpdateMode ? 'banner.updateTitle' : 'banner.saveTitle', activeLanguage);

  const desc = document.createElement('span');
  desc.className = 'KalderaShield-banner-desc';

  if (isUpdateMode && selectedTarget) {
    const accountSummary = [selectedTarget.title, selectedTarget.username || cred.username]
      .filter((part) => Boolean(part && part.trim()))
      .join(' · ');
    desc.textContent = translate('banner.updateDesc', activeLanguage) + (accountSummary ? ` (${accountSummary})` : '');
  } else {
    desc.textContent = translate('banner.saveDesc', activeLanguage) + (cred.username ? ` (${cred.username})` : '');
  }

  text.appendChild(title);
  text.appendChild(desc);

  if (isUpdateMode && classification.candidates.length > 1) {
    const select = document.createElement('select');
    select.className = 'KalderaShield-banner-select';
    select.setAttribute('aria-label', translate('banner.updateAccountLabel', activeLanguage));

    classification.candidates.forEach((candidate, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      const labelTitle = candidate.title || window.location.hostname;
      const labelUser = candidate.username || '---';
      opt.textContent = `${labelTitle} (${labelUser})`;
      if (candidate.id && selectedTarget?.id && candidate.id === selectedTarget.id) {
        opt.selected = true;
      }
      select.appendChild(opt);
    });

    select.addEventListener('change', () => {
      const idx = Number(select.value);
      const picked = classification.candidates[idx];
      if (picked) {
        selectedTarget = picked;
        const accountSummary = [picked.title, picked.username || cred.username]
          .filter((part) => Boolean(part && part.trim()))
          .join(' · ');
        desc.textContent = translate('banner.updateDesc', activeLanguage) + (accountSummary ? ` (${accountSummary})` : '');
      }
    });

    text.appendChild(select);
  }

  info.appendChild(logo);
  info.appendChild(text);

  const actions = document.createElement('div');
  actions.className = 'KalderaShield-banner-actions';

  if (isUpdateMode && selectedTarget) {
    const updateBtn = document.createElement('button');
    updateBtn.type = 'button';
    updateBtn.className = 'KalderaShield-banner-btn KalderaShield-banner-btn-update';
    updateBtn.textContent = translate('banner.updateBtn', activeLanguage);
    updateBtn.addEventListener('click', () => {
      const activeTarget = selectedTarget;
      if (!activeTarget || !activeTarget.id) return;
      safeSendMessage({
        action: 'update_existing_credential',
        credential: {
          id: activeTarget.id,
          title: activeTarget.title || sanitizeCredentialTitle(cred.title || document.title, window.location.hostname),
          username: activeTarget.username || cred.username || '',
          password: cred.password || '',
          url: cred.url || activeTarget.url || window.location.href,
          category: activeTarget.category || 'login',
        },
      }, (res) => {
        dismissBannerElement(banner);
        if (res && res.error === 'vault_locked') {
          showSecurityToast(translate('locked.title', activeLanguage));
        } else if (!res || !res.error) {
          showInfoToast(translate('banner.updatedFeedback', activeLanguage));
        }
      });
    });

    const saveAsNewBtn = document.createElement('button');
    saveAsNewBtn.type = 'button';
    saveAsNewBtn.className = 'KalderaShield-banner-btn KalderaShield-banner-btn-secondary';
    saveAsNewBtn.textContent = translate('banner.saveAsNewBtn', activeLanguage);
    saveAsNewBtn.addEventListener('click', () => {
      safeSendMessage({
        action: 'save_new_credential',
        credential: {
          title: sanitizeCredentialTitle(cred.title || document.title, window.location.hostname),
          username: cred.username || '',
          password: cred.password || '',
          url: cred.url || window.location.href,
          category: 'login',
        },
      }, (res) => {
        dismissBannerElement(banner);
        if (res && res.error === 'vault_locked') {
          showSecurityToast(translate('locked.title', activeLanguage));
        } else if (res && res.error) {
          showSecurityToast(String(res.error));
        } else {
          showInfoToast(translate('banner.saveTitle', activeLanguage));
        }
      });
    });

    actions.appendChild(updateBtn);
    actions.appendChild(saveAsNewBtn);
  } else {
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'KalderaShield-banner-btn KalderaShield-banner-btn-save';
    saveBtn.textContent = translate('banner.saveBtn', activeLanguage);
    saveBtn.addEventListener('click', () => {
      safeSendMessage({
        action: 'save_new_credential',
        credential: {
          title: sanitizeCredentialTitle(cred.title || document.title, window.location.hostname),
          username: cred.username || '',
          password: cred.password || '',
          url: cred.url || window.location.href,
          category: 'login',
        },
      }, (res) => {
        dismissBannerElement(banner);
        if (res && res.error === 'vault_locked') {
          showSecurityToast(translate('locked.title', activeLanguage));
        } else if (res && res.error) {
          showSecurityToast(String(res.error));
        } else {
          showInfoToast(translate('banner.saveTitle', activeLanguage));
        }
      });
    });
    actions.appendChild(saveBtn);
  }

  const dismissBtn = document.createElement('button');
  dismissBtn.type = 'button';
  dismissBtn.className = 'KalderaShield-banner-btn KalderaShield-banner-btn-dismiss';
  dismissBtn.textContent = translate('banner.dismissBtn', activeLanguage);
  dismissBtn.addEventListener('click', () => {
    safeSendMessage({ action: 'clear_pending_credential' }, () => {
      dismissBannerElement(banner);
    });
  });

  actions.appendChild(dismissBtn);

  banner.appendChild(info);
  banner.appendChild(actions);

  root.appendChild(banner);

  // Animation delay
  setTimeout(() => {
    banner.classList.add('show');
  }, 200);
}

// Global state tracking for robust multi-step or separated DOM field detection
let lastActiveUsername = '';
let lastAutofilledUsername = '';
let lastActivePassword = '';
let pendingCheckTimer: ReturnType<typeof setTimeout> | null = null;
let draftInputDebounceTimer: ReturnType<typeof setTimeout> | null = null;

function isConfirmPasswordField(el: HTMLInputElement): boolean {
  const hint = getPasswordFieldHintText(el);
  const confirmKeywords = ['confirm', 'repeat', 'retype', 'verify', 'again', 'tekrar', 'onay', 'dogrula', 'doğrula'];
  return confirmKeywords.some((kw) => hint.includes(kw));
}

function isNonUsernameInput(el: HTMLInputElement): boolean {
  if (!el || el.type === 'password' || el.type === 'hidden' || el.type === 'submit' || el.type === 'button' || el.type === 'search' || el.type === 'checkbox' || el.type === 'radio' || el.type === 'file') {
    return true;
  }
  if (el.disabled || el.readOnly) return true;
  if (!isElementVisible(el)) return true;

  const combined = `${el.name || ''} ${el.id || ''} ${el.className || ''} ${el.getAttribute('placeholder') || ''} ${el.getAttribute('aria-label') || ''}`.toLowerCase();
  
  const ignoredKeywords = [
    'search', 'query', 'arama', 'filter', 'filtre', 'captcha', 'recaptcha',
    'csrf', 'xsrf', 'token', 'otp', 'totp', '2fa', 'pin', 'coupon', 'promo', 'discount',
    'indirim', 'comment', 'yorum', 'msg', 'message', 'mesaj', 'cvv', 'cvc', 'card', 'kart',
    'phone', 'tel', 'telefon', 'mobile', 'address', 'adres', 'city', 'sehir', 'zip', 'postakodu',
    'first_name', 'firstname', 'last_name', 'lastname', 'fullname', 'full_name',
    'surname', 'soyad', 'birth', 'dob', 'company', 'country', 'ulke', 'ülke',
    'tckn', 'iban', 'referral', 'invite'
  ];

  const hasExplicitAccountHint =
    combined.includes('user') ||
    combined.includes('login') ||
    combined.includes('email') ||
    combined.includes('e-posta') ||
    combined.includes('eposta') ||
    combined.includes('kullanici') ||
    combined.includes('kullanıcı');

  for (const kw of ignoredKeywords) {
    if (el.name.toLowerCase() === kw || el.id.toLowerCase() === kw) return true;
    if (combined.includes(kw) && !hasExplicitAccountHint) {
      return true;
    }
  }

  return false;
}

function scoreUsernameCandidate(el: HTMLInputElement, passwordInput: HTMLInputElement): number {
  if (isNonUsernameInput(el)) return -1;

  let score = 0;
  const name = (el.name || '').toLowerCase();
  const id = (el.id || '').toLowerCase();
  const placeholder = (el.getAttribute('placeholder') || '').toLowerCase();
  const autocomplete = (el.getAttribute('autocomplete') || '').toLowerCase();
  const labelText = getInputLabelText(el);

  // Autocomplete standard attribute
  if (autocomplete === 'username' || autocomplete === 'email') score += 100;
  else if (autocomplete.includes('username') || autocomplete.includes('email')) score += 80;

  // Type email
  if (el.type === 'email') score += 90;

  // Strong keyword matches
  const highKeywords = ['username', 'login', 'email', 'e-mail', 'user_id', 'userid', 'loginfmt', 'identifier', 'user_name', 'eposta', 'e-posta', 'kullanici', 'kullanıcı', 'oturum'];
  for (const kw of highKeywords) {
    if (name === kw || id === kw) score += 85;
    else if (name.includes(kw) || id.includes(kw)) score += 70;
    if (placeholder.includes(kw) || labelText.includes(kw)) score += 60;
  }

  // Preceding closeness bonus (closer to password input in DOM is more likely to be username)
  if ((el.compareDocumentPosition(passwordInput) & Node.DOCUMENT_POSITION_PRECEDING) !== 0) {
    score += 20;
  }

  // If the input has a non-empty value, major priority boost
  if (el.value && el.value.trim().length > 0) {
    score += 50;
  }

  return score;
}

function pickBestUsernameCandidate(inputs: HTMLInputElement[], passwordInput: HTMLInputElement): HTMLInputElement | null {
  let bestInput: HTMLInputElement | null = null;
  let bestScore = 0;

  for (const input of inputs) {
    if (input === passwordInput) continue;
    const score = scoreUsernameCandidate(input, passwordInput);
    if (score > bestScore) {
      bestScore = score;
      bestInput = input;
    }
  }

  return bestInput;
}

// Helper to find the best matching username input associated with a password input
function findAssociatedUsernameInput(passwordInput: HTMLInputElement): HTMLInputElement | null {
  // 1. Search inside the enclosing form
  const form = passwordInput.form || passwordInput.closest('form');
  if (form) {
    const inputs = Array.from(form.querySelectorAll('input')) as HTMLInputElement[];
    const best = pickBestUsernameCandidate(inputs, passwordInput);
    if (best) return best;
  }

  // 2. Search upwards through ancestor containers (up to 6 levels)
  let parent = passwordInput.parentElement;
  let depth = 0;
  while (parent && depth < 6 && parent !== document.body) {
    const inputs = Array.from(parent.querySelectorAll('input')) as HTMLInputElement[];
    const best = pickBestUsernameCandidate(inputs, passwordInput);
    if (best) return best;
    parent = parent.parentElement;
    depth++;
  }

  // 3. Fallback: Search all preceding visible text/email inputs in document order
  const allInputs = Array.from(document.querySelectorAll('input')) as HTMLInputElement[];
  const preceding = allInputs.filter(input => (input.compareDocumentPosition(passwordInput) & Node.DOCUMENT_POSITION_PRECEDING) !== 0);
  const bestPreceding = pickBestUsernameCandidate(preceding, passwordInput);
  if (bestPreceding) return bestPreceding;

  return null;
}

// Smartly select the new/active password input from a set of password inputs (critical for Change Password forms)
export function selectSubmittedPasswordInput(inputs: HTMLInputElement[]): HTMLInputElement | null {
  const visible = inputs.filter((el) => isElementVisible(el));
  const candidateInputs = visible.length > 0 ? visible : inputs;
  const filled = candidateInputs.filter((el) => el.value && el.value.length >= 4);
  if (filled.length === 0) {
    return candidateInputs[0] || null;
  }
  if (filled.length === 1) {
    return filled[0]!;
  }

  // Exclude explicit current/old password fields when a new/confirm password field is present
  const nonCurrent = filled.filter((el) => !isCurrentPasswordField(el));
  const pool = nonCurrent.length > 0 ? nonCurrent : filled;

  // Guard confirm-password mismatch on signup / change-password forms
  const confirmFields = pool.filter((el) => isConfirmPasswordField(el));
  const nonConfirmFields = pool.filter((el) => !isConfirmPasswordField(el));
  if (confirmFields.length > 0 && nonConfirmFields.length > 0) {
    const primaryNew = nonConfirmFields.find((el) => isNewOrConfirmPasswordField(el)) || nonConfirmFields[nonConfirmFields.length - 1]!;
    const confirmField = confirmFields[0]!;
    if (primaryNew.value !== confirmField.value) {
      return null;
    }
  }

  // Prefer explicit new/confirm password fields
  const explicitNew = pool.filter((el) => isNewOrConfirmPasswordField(el));
  if (explicitNew.length > 0) {
    return explicitNew[explicitNew.length - 1]!;
  }

  // If two trailing fields have the exact same value (new password + confirm password), pick that
  for (let i = pool.length - 1; i > 0; i--) {
    if (pool[i]!.value === pool[i - 1]!.value) {
      return pool[i]!;
    }
  }

  // Otherwise pick the last filled non-current password field (e.g. [old, new])
  return pool[pool.length - 1]!;
}

// Helper to find active password input on the page or inside container
function findPasswordInput(context?: HTMLElement | null): HTMLInputElement | null {
  if (context) {
    const ctxPasswords = (Array.from(context.querySelectorAll('input[type="password"]')) as HTMLInputElement[])
      .filter((el) => isElementVisible(el));
    if (ctxPasswords.length > 0) {
      const selected = selectSubmittedPasswordInput(ctxPasswords);
      if (selected && selected.value) return selected;
      if (selected === null && ctxPasswords.some((el) => el.value && el.value.length >= 4)) return null;
    }

    const form = context.closest('form');
    if (form) {
      const formPasswords = (Array.from(form.querySelectorAll('input[type="password"]')) as HTMLInputElement[])
        .filter((el) => isElementVisible(el));
      if (formPasswords.length > 0) {
        const formSelected = selectSubmittedPasswordInput(formPasswords);
        if (formSelected && formSelected.value) return formSelected;
        if (formSelected === null && formPasswords.some((el) => el.value && el.value.length >= 4)) return null;
      }
    } else {
      const fallbackContainer = getFallbackContainer(context);
      if (fallbackContainer && fallbackContainer !== context) {
        const containerPasswords = (Array.from(fallbackContainer.querySelectorAll('input[type="password"]')) as HTMLInputElement[])
          .filter((el) => isElementVisible(el));
        if (containerPasswords.length > 0) {
          const containerSelected = selectSubmittedPasswordInput(containerPasswords);
          if (containerSelected && containerSelected.value) return containerSelected;
          if (containerSelected === null && containerPasswords.some((el) => el.value && el.value.length >= 4)) return null;
        }
      }
    }
  }

  // Fallback: document-level visible password inputs with values
  const allPasswords = (Array.from(document.querySelectorAll('input[type="password"]')) as HTMLInputElement[])
    .filter((el) => isElementVisible(el));
  return selectSubmittedPasswordInput(allPasswords);
}

// Update draft credential in background script as user types/blurs
function updateDraftCredential(inputEl: HTMLInputElement) {
  let password = '';
  let username = '';

  if (inputEl.type === 'password') {
    const scope = inputEl.form || inputEl.closest('form') || getFallbackContainer(inputEl);
    const preferredPwInput = scope ? findPasswordInput(scope) : inputEl;
    if (scope && preferredPwInput === null) {
      return;
    }
    const effectivePwInput =
      isCurrentPasswordField(inputEl) && preferredPwInput && preferredPwInput !== inputEl && preferredPwInput.value.length >= 4
        ? preferredPwInput
        : inputEl;

    password = effectivePwInput.value;
    const userInput = findAssociatedUsernameInput(effectivePwInput);
    username = userInput?.value ? userInput.value.trim() : (lastActiveUsername || '');
  } else {
    // If user is typing in a non-password field:
    // Ignore search bars, comments, captcha, personal-info signup fields, etc.
    if (isNonUsernameInput(inputEl)) {
      return;
    }

    const val = inputEl.value.trim();
    if (val && isLoginInput(inputEl)) {
      lastActiveUsername = val;
      username = val;
    } else if (val) {
      username = val;
    }

    const pwInput = findPasswordInput(inputEl.form || inputEl.parentElement);
    if (pwInput) {
      password = pwInput.value;
    }
  }

  if (username && isLoginInput(inputEl)) lastActiveUsername = username;
  if (password) lastActivePassword = password;

  if (password.length < 4) return;

  safeSendMessage({
    action: 'update_draft_credential',
    credential: {
      title: sanitizeCredentialTitle(document.title, window.location.hostname),
      username: username || lastActiveUsername,
      password: password,
      url: window.location.href
    }
  });
}

function evaluatePendingCredential(): void {
  safeSendMessage({ action: 'get_pending_credential' }, (response) => {
    if (response && response.credential) {
      const cred = response.credential as CapturedCredentialPayload;
      if (!cred.password || cred.password.length < 4) {
        safeSendMessage({ action: 'clear_pending_credential' });
        return;
      }
      try {
        const credDomain = extractRegistrableDomainFromUrl(cred.url || window.location.href);
        const currentDomain = extractRegistrableDomainFromUrl(window.location.href);

        if (!credDomain || !currentDomain || credDomain === currentDomain) {
          safeSendMessage(
            { action: 'query_credentials', url: window.location.href },
            (dbResponse) => {
              // Never show a misleading "Save New" banner when the vault is locked or unreachable
              if (!dbResponse || dbResponse.locked || dbResponse.error) {
                return;
              }
              const matchingList: VaultQueryCredential[] =
                Array.isArray(dbResponse.credentials) ? dbResponse.credentials : [];
              const classification = classifyPendingCredential(
                cred,
                matchingList,
                lastFilledCredential?.username || lastActiveUsername || lastAutofilledUsername,
              );

              if (classification.action === 'none') {
                safeSendMessage({ action: 'clear_pending_credential' });
              } else {
                showSavePromptBanner(cred, classification);
              }
            }
          );
        }
      } catch (e) {
        console.warn('Pending credentials verification failed:', e);
      }
    }
  });
}

// Intercept form submissions
function handleFormSubmit(formOrEl?: HTMLElement | null) {
  const scopeHasFilledPassword = Boolean(
    formOrEl &&
    (Array.from(formOrEl.querySelectorAll('input[type="password"]')) as HTMLInputElement[])
      .some((el) => isElementVisible(el) && el.value && el.value.length >= 4),
  );
  const passwordInput = findPasswordInput(formOrEl);
  // If the scope has filled passwords and selection returned null (e.g. confirm-password mismatch),
  // abort without falling back to a stale password.
  if (scopeHasFilledPassword && !passwordInput) return;

  const password = passwordInput?.value || lastActivePassword;
  if (!password || password.length < 4) return;

  let username = '';
  if (passwordInput) {
    const userInput = findAssociatedUsernameInput(passwordInput);
    username = userInput?.value ? userInput.value.trim() : '';
  }
  if (!username) {
    username = lastActiveUsername;
  }

  safeSendMessage({
    action: 'set_pending_credential',
    credential: {
      title: sanitizeCredentialTitle(document.title, window.location.hostname),
      username: username,
      password: password,
      url: window.location.href
    }
  });

  // Clear cached typed password after submit so unrelated SPA clicks do not re-trigger it
  lastActivePassword = '';

  // Also check on-page for SPA / AJAX password changes that do not trigger a full page reload
  if (pendingCheckTimer) {
    clearTimeout(pendingCheckTimer);
  }
  pendingCheckTimer = setTimeout(() => {
    pendingCheckTimer = null;
    evaluatePendingCredential();
  }, 1200);
}

// Setup listeners for submission and real-time typing
document.addEventListener('input', (e) => {
  if (isProgrammaticAutofill) return;
  const target = e.target as HTMLInputElement | null;
  if (target && target.tagName === 'INPUT' && (target.type === 'password' || target.type === 'text' || target.type === 'email')) {
    if (draftInputDebounceTimer) {
      clearTimeout(draftInputDebounceTimer);
    }
    draftInputDebounceTimer = setTimeout(() => {
      draftInputDebounceTimer = null;
      updateDraftCredential(target);
    }, 250);
  }
}, true);

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const target = e.target as HTMLInputElement | null;
  if (target && target.tagName === 'INPUT' && target.type === 'password' && target.value.length >= 4) {
    updateDraftCredential(target);
    handleFormSubmit(target.form || target.closest('form') || getFallbackContainer(target));
  }
}, true);

document.addEventListener('blur', (e) => {
  const target = e.target as HTMLInputElement;
  if (target && target.tagName === 'INPUT' && (target.type === 'password' || target.type === 'text' || target.type === 'email')) {
    updateDraftCredential(target);
  }
}, true);

document.addEventListener('change', (e) => {
  const target = e.target as HTMLInputElement;
  if (target && target.tagName === 'INPUT' && (target.type === 'password' || target.type === 'text' || target.type === 'email')) {
    updateDraftCredential(target);
  }
}, true);

document.addEventListener('submit', (e) => {
  handleFormSubmit(e.target as HTMLElement);
}, true);

document.addEventListener('click', (e) => {
  const rawTarget = e.target as HTMLElement | null;
  const target = rawTarget?.closest?.('button, input[type="submit"], input[type="button"], [role="button"], a') as HTMLElement | null;
  if (target) {
    const tag = target.tagName.toUpperCase();
    const type = target.getAttribute('type');
    const textContent = `${target.textContent || ''} ${(target as HTMLInputElement).value || ''}`.toLowerCase();
    const submitKeywords = [
      'giriş', 'login', 'kaydet', 'save', 'register', 'sign', 'sign up', 'signup',
      'oturumu aç', 'güncelle', 'değiştir', 'update', 'change', 'reset', 'sıfırla',
      'yenile', 'confirm', 'onayla', 'continue', 'devam', 'submit', 'oluştur',
      'create', 'üye ol', 'kayıt', 'kayıt ol', 'hesap oluştur',
      'şifreyi kaydet', 'parolayı değiştir', 'şifre değiştir', 'parola güncelle', 'save password',
    ];
    const matchesKeyword = submitKeywords.some((kw) => textContent.includes(kw));
    const isSubmit = (tag === 'BUTTON' || tag === 'INPUT')
      ? (type === 'submit' || matchesKeyword)
      : matchesKeyword;
    if (isSubmit) {
      handleFormSubmit(target.closest('form') || getFallbackContainer(target) || target.parentElement);
    }
  }
}, true);

// Initial check for pending credentials on load
setTimeout(() => {
  evaluatePendingCredential();
}, 800);

// Setup debounced mutation observer to scan for dynamically loaded / revealed SPA fields
let scanDebounceTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleScanAndInject(): void {
  if (scanDebounceTimer !== null) return;
  scanDebounceTimer = setTimeout(() => {
    scanDebounceTimer = null;
    scanAndInject();
  }, 100);
}

if (typeof document !== 'undefined' && document.body) {
  const observer = new MutationObserver((mutations) => {
    const hasRelevantMutation = mutations.some((m) => {
      if (shadowHost && (m.target === shadowHost || shadowHost.contains(m.target))) {
        return false;
      }
      return true;
    });
    if (hasRelevantMutation) {
      scheduleScanAndInject();
    }
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['type', 'hidden', 'disabled', 'readonly'],
  });
}

// Initial scan
if (typeof document !== 'undefined' && document.body) {
  scanAndInject();
}
initializePhishingCheck();
