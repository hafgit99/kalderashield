/**
 * @vitest-environment jsdom
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { fillTotpOnPage, normalizeTotpCode } from './totpAutofill';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('totpAutofill', () => {
  it('strips spaces and dashes from formatted TOTP codes', () => {
    expect(normalizeTotpCode('482 910')).toBe('482910');
    expect(normalizeTotpCode(' 123-456 ')).toBe('123456');
    expect(normalizeTotpCode('98765432')).toBe('98765432');
  });

  it('never writes a 2FA code into focused login, username, email, or password fields', () => {
    document.body.innerHTML = `
      <form>
        <input id="login-field" name="login" type="text" placeholder="Login" />
        <input id="email-field" type="email" autocomplete="username" />
        <input id="password-field" type="password" autocomplete="current-password" />
      </form>
    `;

    const loginInput = document.getElementById('login-field') as HTMLInputElement;
    loginInput.focus();

    const result = fillTotpOnPage(document, '482 910');
    expect(result).toEqual({ filled: false, mode: 'none', filledCount: 0 });
    expect(loginInput.value).toBe('');
  });

  it('fills the genuine OTP input even when a login input still has focus', () => {
    document.body.innerHTML = `
      <form>
        <input id="login-field" name="login" type="text" placeholder="Login" />
        <input id="otp-field" name="otp" type="text" autocomplete="one-time-code" maxlength="6" />
      </form>
    `;

    const loginInput = document.getElementById('login-field') as HTMLInputElement;
    const otpInput = document.getElementById('otp-field') as HTMLInputElement;
    const onInput = vi.fn();
    const onChange = vi.fn();
    otpInput.addEventListener('input', onInput);
    otpInput.addEventListener('change', onChange);

    loginInput.focus();
    const result = fillTotpOnPage(document, '482 910');

    expect(result).toEqual({ filled: true, mode: 'single', filledCount: 1 });
    expect(loginInput.value).toBe('');
    expect(otpInput.value).toBe('482910');
    expect(onInput).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('fills split 6-box OTP inputs digit by digit with input and change events', () => {
    document.body.innerHTML = `
      <form>
        <div class="otp-group">
          <input type="text" inputmode="numeric" maxlength="1" aria-label="Digit 1" />
          <input type="text" inputmode="numeric" maxlength="1" aria-label="Digit 2" />
          <input type="text" inputmode="numeric" maxlength="1" aria-label="Digit 3" />
          <input type="text" inputmode="numeric" maxlength="1" aria-label="Digit 4" />
          <input type="text" inputmode="numeric" maxlength="1" aria-label="Digit 5" />
          <input type="text" inputmode="numeric" maxlength="1" aria-label="Digit 6" />
        </div>
      </form>
    `;

    const boxes = Array.from(document.querySelectorAll<HTMLInputElement>('.otp-group input'));
    const inputEvents: string[] = [];
    boxes.forEach((box, idx) => {
      box.addEventListener('input', () => inputEvents.push(`${idx}:${box.value}`));
    });

    const result = fillTotpOnPage(document, '739 205');
    expect(result).toEqual({ filled: true, mode: 'split', filledCount: 6 });
    expect(boxes.map((b) => b.value)).toEqual(['7', '3', '9', '2', '0', '5']);
    expect(inputEvents).toEqual(['0:7', '1:3', '2:9', '3:2', '4:0', '5:5']);
  });

  it('skips hidden decoy OTP inputs and fills the visible Turkish verification code input', () => {
    document.body.innerHTML = `
      <form>
        <input type="hidden" name="otp" value="" />
        <div style="display: none">
          <input id="hidden-otp" name="totp" type="text" />
        </div>
        <label for="verify-tr">Doğrulama Kodu</label>
        <input id="verify-tr" name="dogrulama_kodu" type="text" inputmode="numeric" maxlength="6" />
      </form>
    `;

    const hiddenOtp = document.getElementById('hidden-otp') as HTMLInputElement;
    const visibleOtp = document.getElementById('verify-tr') as HTMLInputElement;

    const result = fillTotpOnPage(document, '654321');
    expect(result).toEqual({ filled: true, mode: 'single', filledCount: 1 });
    expect(hiddenOtp.value).toBe('');
    expect(visibleOtp.value).toBe('654321');
  });

  it('ignores non-OTP fields like postal code, coupon code, search, or CVV', () => {
    document.body.innerHTML = `
      <form>
        <input name="postal_code" placeholder="Postal code" type="text" maxlength="6" />
        <input name="coupon_code" placeholder="Promo code" type="text" maxlength="6" />
        <input name="cvv" placeholder="Security code" autocomplete="cc-csc" type="text" maxlength="4" />
        <input name="search" type="search" placeholder="Search..." />
      </form>
    `;

    const result = fillTotpOnPage(document, '112233');
    expect(result).toEqual({ filled: false, mode: 'none', filledCount: 0 });
  });

  it('detects and fills an OTP input inside an open Shadow DOM root', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const otpInput = document.createElement('input');
    otpInput.setAttribute('autocomplete', 'one-time-code');
    otpInput.setAttribute('inputmode', 'numeric');
    otpInput.maxLength = 6;
    shadow.appendChild(otpInput);

    const result = fillTotpOnPage(document, '901 234');
    expect(result).toEqual({ filled: true, mode: 'single', filledCount: 1 });
    expect(otpInput.value).toBe('901234');
  });
});
