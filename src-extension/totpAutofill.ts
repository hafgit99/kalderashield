/**
 * @file totpAutofill.ts
 * @description Smart, login-safe 2FA / TOTP field detection and filling for the
 * KalderaShield browser extension.
 *
 * Solves two real-world browser autofill bugs:
 * 1. Never writes a 2FA code into username, email, login, password, or search
 *    inputs — even if one of those fields still has keyboard focus.
 * 2. Properly fills BOTH single-field OTP inputs (React/Vue/Angular controlled)
 *    AND split multi-box OTP inputs (e.g. 6 separate maxlength="1" digit boxes
 *    used by GitHub, Cloudflare, Microsoft, Google, banks, and exchanges).
 *
 * @license SPDX-License-Identifier: Apache-2.0
 */

export interface TotpFillResult {
  filled: boolean;
  mode: 'split' | 'single' | 'none';
  filledCount: number;
}

const DISALLOWED_INPUT_TYPES = new Set([
  'hidden',
  'password',
  'email',
  'search',
  'url',
  'checkbox',
  'radio',
  'submit',
  'button',
  'reset',
  'file',
  'image',
  'range',
  'color',
  'date',
  'datetime-local',
  'month',
  'time',
  'week',
]);

const DISALLOWED_AUTOCOMPLETE = new Set([
  'username',
  'email',
  'current-password',
  'new-password',
  'name',
  'given-name',
  'family-name',
  'additional-name',
  'nickname',
  'organization',
  'street-address',
  'postal-code',
  'tel',
  'cc-name',
  'cc-number',
  'cc-exp',
  'cc-exp-month',
  'cc-exp-year',
  'cc-csc',
]);

const STRONG_OTP_PATTERN =
  /(?:^|[\s_\-.[\]/])(otp|totp|2fa|mfa|two[-_ ]?factor|one[-_ ]?time|authenticator|auth[-_ ]?code|verification[-_ ]?code|verify[-_ ]?code|security[-_ ]?code|passcode|sms[-_ ]?code|do[gğ]rulama|tek[\s_-]*kullan[ıi]ml[ıi]k)(?:$|[\s_\-.[\]/0-9])/i;

const MEDIUM_OTP_PATTERN =
  /(?:^|[\s_\-.[\]/])(code|token|pin|kod|kodu|digit|char|verification|verify)(?:$|[\s_\-.[\]/0-9])/i;

const LOGIN_OR_NON_OTP_PATTERN =
  /(?:^|[\s_\-.[\]/])(login|log[-_ ]?in|sign[-_ ]?in|signin|user|username|user[-_ ]?name|userid|email|e[-_ ]?mail|mail|passwd|password|pwd|pass|sifre|şifre|parola|kullanici|kullanıcı|hesap|account|search|query|ara|arama|filter|captcha|coupon|promo|discount|voucher|referral|invite|postal|postcode|zip|zipcode|country|area[-_ ]?code|phone|telefon|cvv|cvc|card)(?:$|[\s_\-.[\]/])/i;

const SPLIT_DIGIT_HINT_PATTERN =
  /(?:digit|char|otp|code|pin|box|cell|index|kod|rakam|hane)/i;

/**
 * Normalizes a TOTP code by stripping whitespace and separators so 6-8 digit
 * codes fit cleanly inside maxlength="6" and type="number" inputs.
 */
export function normalizeTotpCode(raw: string): string {
  return raw.replace(/[\s-]+/g, '').trim();
}

function getAssociatedLabelText(input: HTMLInputElement): string {
  const parts: string[] = [];
  if (input.labels && input.labels.length > 0) {
    for (const label of Array.from(input.labels)) {
      if (label.textContent) parts.push(label.textContent.trim());
    }
  }
  const labelledBy = input.getAttribute('aria-labelledby');
  if (labelledBy && input.ownerDocument) {
    for (const id of labelledBy.split(/\s+/)) {
      const el = input.ownerDocument.getElementById(id);
      if (el?.textContent) parts.push(el.textContent.trim());
    }
  }
  return parts.join(' ');
}

function getInputDescriptor(input: HTMLInputElement): string {
  return [
    input.getAttribute('autocomplete') || '',
    input.name || '',
    input.id || '',
    input.placeholder || '',
    input.getAttribute('aria-label') || '',
    input.getAttribute('data-testid') || '',
    input.getAttribute('data-test') || '',
    getAssociatedLabelText(input),
  ]
    .filter(Boolean)
    .join(' ');
}

export function isVisibleEditableOtpCandidate(input: HTMLInputElement): boolean {
  if (!input || input.tagName !== 'INPUT') return false;
  if (input.disabled || input.readOnly || input.hidden) return false;

  const type = (input.getAttribute('type') || input.type || 'text').toLowerCase();
  if (DISALLOWED_INPUT_TYPES.has(type)) return false;

  if (input.getAttribute('aria-hidden') === 'true') return false;

  const style = typeof window !== 'undefined' && typeof window.getComputedStyle === 'function'
    ? window.getComputedStyle(input)
    : null;
  if (style) {
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      return false;
    }
  }

  // Also reject inputs hidden inside a display:none / hidden ancestor
  let parent: HTMLElement | null = input.parentElement;
  while (parent) {
    if (parent.hidden || parent.getAttribute('aria-hidden') === 'true') return false;
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      const pStyle = window.getComputedStyle(parent);
      if (pStyle.display === 'none' || pStyle.visibility === 'hidden') return false;
    }
    parent = parent.parentElement;
  }

  return true;
}

export function isLoginOrNonOtpInput(input: HTMLInputElement): boolean {
  const autocomplete = (input.getAttribute('autocomplete') || '').trim().toLowerCase();
  if (autocomplete === 'one-time-code') return false;
  if (autocomplete && DISALLOWED_AUTOCOMPLETE.has(autocomplete)) return true;

  const descriptor = getInputDescriptor(input);
  if (STRONG_OTP_PATTERN.test(descriptor)) return false;

  return LOGIN_OR_NON_OTP_PATTERN.test(descriptor);
}

function isSingleDigitBox(input: HTMLInputElement): boolean {
  const maxLenAttr = input.getAttribute('maxlength');
  if (maxLenAttr !== null && Number.parseInt(maxLenAttr, 10) === 1) return true;
  if (input.maxLength === 1) return true;
  const sizeAttr = input.getAttribute('size');
  if (sizeAttr !== null && Number.parseInt(sizeAttr, 10) === 1) return true;
  return false;
}

/**
 * Collects all visible editable inputs across the document and open shadow roots
 * (skipping KalderaShield's own shadow overlay host).
 */
export function collectEditableInputs(root: Document | ShadowRoot): HTMLInputElement[] {
  const results: HTMLInputElement[] = [];
  const visit = (node: Document | ShadowRoot | Element) => {
    const inputs = node.querySelectorAll('input');
    for (const input of Array.from(inputs)) {
      if (isVisibleEditableOtpCandidate(input)) {
        results.push(input);
      }
    }
    const allElements = node.querySelectorAll('*');
    for (const el of Array.from(allElements)) {
      if (el.id === 'KalderaShield-root-host') continue;
      if (el.shadowRoot) {
        visit(el.shadowRoot);
      }
    }
  };
  visit(root);
  return results;
}

/**
 * Detects a split multi-box OTP widget (typically 4 to 8 single-character boxes
 * living inside the same ancestor container or form).
 */
export function findSplitOtpGroup(
  anchor: HTMLInputElement,
  codeLength: number,
): HTMLInputElement[] | null {
  if (!isVisibleEditableOtpCandidate(anchor) || isLoginOrNonOtpInput(anchor)) {
    return null;
  }

  const descriptor = getInputDescriptor(anchor);
  const anchorLooksSplit = isSingleDigitBox(anchor) || SPLIT_DIGIT_HINT_PATTERN.test(descriptor);
  if (!anchorLooksSplit) return null;

  let container: Element | null = anchor.parentElement;
  for (let depth = 0; depth < 5 && container; depth += 1) {
    const candidates = Array.from(container.querySelectorAll('input')).filter(
      (el): el is HTMLInputElement =>
        isVisibleEditableOtpCandidate(el) && !isLoginOrNonOtpInput(el),
    );
    const digitBoxes = candidates.filter((el) => isSingleDigitBox(el));

    if (digitBoxes.length >= 4 && digitBoxes.length <= 8 && digitBoxes.includes(anchor)) {
      // Exact match to TOTP length (e.g. 6 boxes for 6-digit code) is ideal
      if (digitBoxes.length === codeLength) return digitBoxes;
      // Otherwise accept when container has only these digit boxes
      if (digitBoxes.length === candidates.length) return digitBoxes;
    }
    if (container.tagName === 'FORM') break;
    container = container.parentElement;
  }

  return null;
}

function hasVisiblePasswordField(doc: Document): boolean {
  const pwInputs = doc.querySelectorAll('input[type="password"]');
  for (const el of Array.from(pwInputs)) {
    const input = el as HTMLInputElement;
    if (input.disabled || input.hidden) continue;
    const style = typeof window !== 'undefined' && typeof window.getComputedStyle === 'function'
      ? window.getComputedStyle(input)
      : null;
    if (style && (style.display === 'none' || style.visibility === 'hidden')) continue;
    return true;
  }
  return false;
}

export function scoreOtpCandidate(
  input: HTMLInputElement,
  activeElement: Element | null,
  codeLength: number,
  pageHasPasswordField: boolean,
): number {
  if (!isVisibleEditableOtpCandidate(input)) return -1;
  if (isLoginOrNonOtpInput(input)) return -1;

  let score = 0;
  const autocomplete = (input.getAttribute('autocomplete') || '').trim().toLowerCase();
  const descriptor = getInputDescriptor(input);
  const inputMode = (input.getAttribute('inputmode') || '').trim().toLowerCase();
  const type = (input.getAttribute('type') || input.type || 'text').toLowerCase();
  const maxLenAttr = input.getAttribute('maxlength');
  const maxLen = maxLenAttr !== null ? Number.parseInt(maxLenAttr, 10) : input.maxLength;

  if (autocomplete === 'one-time-code') {
    score += 100;
  }
  if (STRONG_OTP_PATTERN.test(descriptor)) {
    score += 65;
  } else if (MEDIUM_OTP_PATTERN.test(descriptor)) {
    score += 35;
  }

  if (inputMode === 'numeric' || inputMode === 'decimal' || type === 'number') {
    score += 18;
  } else if (type === 'tel') {
    score += 10;
  }

  if (maxLen >= 4 && maxLen <= 8) {
    score += maxLen === codeLength ? 28 : 18;
  } else if (maxLen === 1) {
    const group = findSplitOtpGroup(input, codeLength);
    if (group) {
      score += group.length === codeLength ? 55 : 35;
    } else {
      // An isolated maxlength="1" box that is not part of a multi-box group
      return -1;
    }
  }

  // Keyboard focus bonus — ONLY for non-login inputs!
  if (activeElement === input) {
    if (score > 0) {
      score += 40;
    } else if (!pageHasPasswordField) {
      // Bare focused input on a dedicated 2FA step with no login/password signals
      score += 20;
    }
  }

  return score;
}

function setNativeInputValue(input: HTMLInputElement, value: string): void {
  const proto = input.ownerDocument?.defaultView?.HTMLInputElement?.prototype ?? HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) {
    setter.call(input, value);
  } else {
    input.value = value;
  }
}

function dispatchControlledInputEvents(input: HTMLInputElement, data: string): void {
  try {
    if (typeof InputEvent === 'function') {
      input.dispatchEvent(
        new InputEvent('beforeinput', {
          bubbles: true,
          cancelable: true,
          data,
          inputType: 'insertText',
        }),
      );
    }
  } catch {
    // Ignore in environments without InputEvent constructor support
  }

  try {
    if (typeof InputEvent === 'function') {
      input.dispatchEvent(
        new InputEvent('input', {
          bubbles: true,
          data,
          inputType: 'insertText',
        }),
      );
    } else {
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  } catch {
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  input.dispatchEvent(new Event('change', { bubbles: true }));

  try {
    if (typeof KeyboardEvent === 'function') {
      input.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: data.slice(-1) || '0' }));
    }
  } catch {
    // Ignore
  }
}

/**
 * Finds the best genuine 2FA/OTP target on the page (either a split digit-box
 * group or a single OTP field) and fills it cleanly without ever touching login,
 * username, email, password, or search inputs.
 */
export function fillTotpOnPage(doc: Document, rawCode: string): TotpFillResult {
  const code = normalizeTotpCode(rawCode);
  if (!code) {
    return { filled: false, mode: 'none', filledCount: 0 };
  }

  const inputs = collectEditableInputs(doc);
  if (inputs.length === 0) {
    return { filled: false, mode: 'none', filledCount: 0 };
  }

  const activeEl = doc.activeElement;
  const pageHasPassword = hasVisiblePasswordField(doc);

  let bestInput: HTMLInputElement | null = null;
  let bestScore = 0;

  for (const input of inputs) {
    const score = scoreOtpCandidate(input, activeEl, code.length, pageHasPassword);
    if (score > bestScore) {
      bestScore = score;
      bestInput = input;
    }
  }

  // Require a minimum confidence threshold (>= 20) so we never fill unrelated text boxes
  if (!bestInput || bestScore < 20) {
    return { filled: false, mode: 'none', filledCount: 0 };
  }

  // 1. Check if the winning input belongs to a split multi-box OTP widget
  const splitGroup = findSplitOtpGroup(bestInput, code.length);
  if (splitGroup && splitGroup.length >= 4) {
    const count = Math.min(splitGroup.length, code.length);
    for (let i = 0; i < count; i += 1) {
      const box = splitGroup[i]!;
      const ch = code[i]!;
      box.focus();
      setNativeInputValue(box, ch);
      dispatchControlledInputEvents(box, ch);
    }
    return { filled: true, mode: 'split', filledCount: count };
  }

  // 2. Single-box OTP input
  bestInput.focus();
  setNativeInputValue(bestInput, code);
  dispatchControlledInputEvents(bestInput, code);
  return { filled: true, mode: 'single', filledCount: 1 };
}
