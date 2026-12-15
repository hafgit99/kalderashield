/**
 * Sanitizes and bounds auto-captured web page titles before saving credentials
 * from the browser extension into KalderaShield.
 *
 * Prevents noisy document.title strings (unread counters, newlines, SEO taglines,
 * 200+ char strings) from cluttering vault entries across desktop and mobile UIs.
 */

export const MAX_CAPTURED_CREDENTIAL_TITLE_LENGTH = 64;

const LEADING_UNREAD_COUNTER_RE = /^(?:\(\d{1,6}\+?\)|\[\d{1,6}\+?\])\s+/;
const TRAILING_SEPARATOR_CHARS = new Set([' ', '-', '–', '—', '|', ':', ',', ';', '/', '·', '•']);

function normalizeHostname(hostname?: string | null): string {
  const cleaned = (hostname || '').trim().replace(/^www\./i, '');
  return cleaned;
}

function stripTrailingSeparators(value: string): string {
  let end = value.length;
  while (end > 0 && TRAILING_SEPARATOR_CHARS.has(value.charAt(end - 1))) {
    end -= 1;
  }
  return value.slice(0, end);
}

export function sanitizeCredentialTitle(
  rawTitle: string | undefined | null,
  hostname?: string | null,
  maxLength: number = MAX_CAPTURED_CREDENTIAL_TITLE_LENGTH,
): string {
  const cap = Math.max(8, Math.floor(maxLength));
  let normalized = typeof rawTitle === 'string' ? rawTitle.replace(/\s+/g, ' ').trim() : '';

  while (normalized.length > 0 && LEADING_UNREAD_COUNTER_RE.test(normalized)) {
    const next = normalized.replace(LEADING_UNREAD_COUNTER_RE, '').trim();
    if (next.length >= normalized.length) break;
    normalized = next;
  }

  if (!normalized) {
    normalized = normalizeHostname(hostname);
  }

  if (!normalized || normalized.length <= cap) {
    return normalized;
  }

  const sliceBudget = cap - 1; // Reserve 1 char for '…'
  const candidate = normalized.slice(0, sliceBudget);
  const lastSpace = candidate.lastIndexOf(' ');
  const minWordBoundary = Math.floor(sliceBudget * 0.6);

  const cut = lastSpace >= minWordBoundary ? candidate.slice(0, lastSpace) : candidate;
  const trimmed = stripTrailingSeparators(cut);
  const safeBase = trimmed.length > 0 ? trimmed : candidate.trimEnd();

  return `${safeBase}…`;
}
