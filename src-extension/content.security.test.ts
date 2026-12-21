/**
 * @vitest-environment jsdom
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('extension secure password generator', () => {
  beforeEach(() => {
    vi.resetModules();
    document.body.innerHTML = '';
    vi.stubGlobal('chrome', {
      runtime: {
        onMessage: { addListener: vi.fn() },
        sendMessage: vi.fn((_message: unknown, callback?: (response: unknown) => void) => {
          callback?.({});
        }),
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('uses WebCrypto-backed unbiased selection and never Math.random', async () => {
    const mathRandomSpy = vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('Math.random must not be used by extension password generation');
    });

    const { generateSecurePassword } = await import('./content');
    const password = generateSecurePassword(32);

    expect(password).toHaveLength(32);
    expect(password).toMatch(/[a-z]/);
    expect(password).toMatch(/[A-Z]/);
    expect(password).toMatch(/[0-9]/);
    expect([...password].some((char) => '!@#$%^&*()-_=+[]{}|;:,.<>?'.includes(char))).toBe(true);
    expect(mathRandomSpy).not.toHaveBeenCalled();
  });

  it('enforces a minimum generated length that preserves all required character groups', async () => {
    const { generateSecurePassword } = await import('./content');

    const password = generateSecurePassword(1);

    expect(password).toHaveLength(4);
    expect(password).toMatch(/[a-z]/);
    expect(password).toMatch(/[A-Z]/);
    expect(password).toMatch(/[0-9]/);
    expect([...password].some((char) => '!@#$%^&*()-_=+[]{}|;:,.<>?'.includes(char))).toBe(true);
  });
});

describe('extension password-change detection & visible inline generator', () => {
  let capturedShadowRoot: ShadowRoot | null = null;
  let sendMessageMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    document.body.innerHTML = '';
    capturedShadowRoot = null;

    const origAttachShadow = Element.prototype.attachShadow;
    vi.spyOn(Element.prototype, 'attachShadow').mockImplementation(function (this: Element, init: ShadowRootInit) {
      const root = origAttachShadow.call(this, init);
      capturedShadowRoot = root;
      return root;
    });

    sendMessageMock = vi.fn((_message: unknown, callback?: (response: unknown) => void) => {
      callback?.({});
    });

    vi.stubGlobal('chrome', {
      runtime: {
        onMessage: { addListener: vi.fn() },
        sendMessage: sendMessageMock,
      },
      storage: {
        local: {
          get: vi.fn((_keys, callback) => callback?.({})),
          set: vi.fn(),
        },
      },
    });
    vi.stubGlobal('navigator', {
      language: 'en',
      clipboard: {
        writeText: vi.fn(async () => undefined),
        readText: vi.fn(async () => ''),
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('classifies pending credentials into none, update, or save accurately', async () => {
    const { classifyPendingCredential } = await import('./content');
    const saved = [
      { id: 'cred-1', title: 'Example', username: 'alice@example.com', password: 'OldPassword!1', url: 'https://example.com' },
      { id: 'cred-2', title: 'Example Work', username: 'work@example.com', password: 'WorkPassword!1', url: 'https://example.com' },
    ];

    // Exact match -> no banner
    expect(
      classifyPendingCredential({ username: 'alice@example.com', password: 'OldPassword!1' }, saved),
    ).toEqual({ action: 'none' });

    // Existing account with new password -> update that exact account
    const sameUserUpdate = classifyPendingCredential(
      { username: 'ALICE@example.com', password: 'NewPassword!9' },
      saved,
    );
    expect(sameUserUpdate.action).toBe('update');
    if (sameUserUpdate.action === 'update') {
      expect(sameUserUpdate.target.id).toBe('cred-1');
    }

    // Brand new username on same site -> save new credential
    expect(
      classifyPendingCredential({ username: 'charlie@example.com', password: 'BrandNew!9' }, saved),
    ).toEqual({ action: 'save' });

    // Password-change form without username field -> update matching site account (preferring last used account)
    const noUserUpdate = classifyPendingCredential(
      { username: '', password: 'RotatedPassword!9' },
      saved,
      'work@example.com',
    );
    expect(noUserUpdate.action).toBe('update');
    if (noUserUpdate.action === 'update') {
      expect(noUserUpdate.target.id).toBe('cred-2');
      expect(noUserUpdate.candidates).toHaveLength(2);
    }
  });

  it('picks the new password (not current password) and never overwrites current-password on change-password forms', async () => {
    const { findFillableNewPasswordTargets, selectSubmittedPasswordInput } = await import('./content');

    document.body.innerHTML = `
      <form id="pw-change">
        <input id="oldPw" type="password" name="current_password" autocomplete="current-password" value="OldPass!123" />
        <input id="newPw" type="password" name="new_password" autocomplete="new-password" value="NewPass!456" />
        <input id="confirmPw" type="password" name="confirm_password" autocomplete="new-password" value="NewPass!456" />
      </form>
    `;

    const oldPw = document.getElementById('oldPw') as HTMLInputElement;
    const newPw = document.getElementById('newPw') as HTMLInputElement;
    const confirmPw = document.getElementById('confirmPw') as HTMLInputElement;

    // Submitting change-password form must capture the NEW password, never current_password
    expect(selectSubmittedPasswordInput([oldPw, newPw, confirmPw])).toBe(confirmPw);

    // Generating a password from newPw fills newPw + confirmPw while leaving oldPw untouched
    const targets = findFillableNewPasswordTargets(newPw);
    expect(targets).toContain(newPw);
    expect(targets).toContain(confirmPw);
    expect(targets).not.toContain(oldPw);
  });

  it('shows generated password visibly in plain text inside Shadow DOM and fills target + confirm without dots', async () => {
    document.body.innerHTML = `
      <form id="signup-form">
        <div><input id="currentPw" type="password" autocomplete="current-password" value="Existing!123" /></div>
        <div><input id="newPw" type="password" autocomplete="new-password" /></div>
        <div><input id="confirmPw" type="password" name="confirm_password" /></div>
      </form>
    `;

    sendMessageMock.mockImplementation((msg: { action?: string }, cb?: (res: unknown) => void) => {
      if (msg.action === 'query_credentials') {
        cb?.({ locked: false, credentials: [] });
        return;
      }
      cb?.({});
    });

    await import('./content');

    const newPw = document.getElementById('newPw') as HTMLInputElement;
    const confirmPw = document.getElementById('confirmPw') as HTMLInputElement;
    const currentPw = document.getElementById('currentPw') as HTMLInputElement;
    expect(capturedShadowRoot).not.toBeNull();
    expect(newPw.parentElement?.querySelector('.KalderaShield-icon-btn')).toBeNull();
    expect(newPw.parentElement?.classList.contains('KalderaShield-input-container')).toBe(false);
    expect(document.head.querySelectorAll('style').length).toBe(0);
    const iconBtn = capturedShadowRoot!.querySelector('.KalderaShield-icon-btn[data-target-id="newPw"]') as HTMLButtonElement;
    expect(iconBtn).toBeTruthy();

    // Open dropdown via extension icon button
    iconBtn.click();

    const genTrigger = capturedShadowRoot!.querySelector('.KalderaShield-gen-trigger') as HTMLElement;
    expect(genTrigger).toBeTruthy();
    genTrigger.click();

    const preview = capturedShadowRoot!.querySelector('[data-testid="generated-password-preview"]') as HTMLElement;
    expect(preview).toBeTruthy();
    expect(preview.getAttribute('data-revealed')).toBe('true');

    const visiblePassword = preview.textContent || '';
    expect(visiblePassword).toHaveLength(20);
    expect(visiblePassword).not.toMatch(/^•+$/);

    // Toggle hide -> shows bullets, toggle show -> restores exact password
    const eyeBtn = capturedShadowRoot!.querySelector('.KalderaShield-gen-eye-btn') as HTMLButtonElement;
    eyeBtn.click();
    expect(preview.getAttribute('data-revealed')).toBe('false');
    expect(preview.textContent).toBe('•'.repeat(20));

    eyeBtn.click();
    expect(preview.getAttribute('data-revealed')).toBe('true');
    expect(preview.textContent).toBe(visiblePassword);

    // Click Use Password -> fills newPw + confirmPw, leaves currentPw untouched
    const useBtn = capturedShadowRoot!.querySelector('.KalderaShield-gen-btn-primary') as HTMLButtonElement;
    useBtn.click();

    expect(newPw.value).toBe(visiblePassword);
    expect(confirmPw.value).toBe(visiblePassword);
    expect(currentPw.value).toBe('Existing!123');
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(visiblePassword);
  });

  it('prompts to update an existing saved credential when password changes on a site', async () => {
    let storedPending: unknown = null;

    sendMessageMock.mockImplementation((msg: { action?: string; credential?: unknown }, cb?: (res: unknown) => void) => {
      if (msg.action === 'set_pending_credential') {
        storedPending = msg.credential;
        cb?.({ status: 'ok' });
        return;
      }
      if (msg.action === 'get_pending_credential') {
        cb?.({ credential: storedPending });
        return;
      }
      if (msg.action === 'query_credentials') {
        cb?.({
          locked: false,
          credentials: [
            {
              id: 'vault-item-99',
              title: 'My Site',
              username: 'alice@example.com',
              password: 'OldPassword!1',
              url: window.location.href,
              category: 'login',
            },
          ],
        });
        return;
      }
      cb?.({ status: 'ok', updated: true });
    });

    document.body.innerHTML = `
      <form id="change-pw-form">
        <input id="cur" type="password" autocomplete="current-password" value="OldPassword!1" />
        <input id="new1" type="password" autocomplete="new-password" value="BrandNewPass!2026" />
        <input id="new2" type="password" name="confirm_password" value="BrandNewPass!2026" />
        <button type="submit">Şifreyi Güncelle</button>
      </form>
    `;

    await import('./content');

    // Submit the change-password form (SPA flow without page reload)
    const form = document.getElementById('change-pw-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    // Advance SPA evaluation timer (1200ms)
    await vi.advanceTimersByTimeAsync(1300);

    expect(capturedShadowRoot).not.toBeNull();
    const updateBtn = capturedShadowRoot!.querySelector('.KalderaShield-banner-btn-update') as HTMLButtonElement;
    expect(updateBtn).toBeTruthy();

    updateBtn.click();

    expect(sendMessageMock).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'update_existing_credential',
        credential: expect.objectContaining({
          id: 'vault-item-99',
          username: 'alice@example.com',
          password: 'BrandNewPass!2026',
        }),
      }),
      expect.any(Function),
    );
  });
});

describe('extension popup secure clipboard copy', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = `
      <div id="lockedScreen"></div>
      <div id="credentialList"></div>
      <div id="searchWrapper"></div>
      <input id="searchInput" />
      <div id="phishingBanner"></div>
      <span id="phishingText"></span>
      <select id="langSelect"><option value="en">en</option></select>
      <button id="themeToggle"></button>
      <div id="toast"></div>
      <button id="focusAppBtn"></button>
      <button type="button" id="autoSubmitBtn"></button>
      <span id="autoSubmitText"></span>
      <h1 id="lockedTitle"></h1>
      <p id="lockedDesc"></p>
    `;
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          get: vi.fn((_keys, callback) => callback?.({})),
          set: vi.fn(),
        },
      },
      runtime: {
        sendMessage: vi.fn(),
      },
      tabs: {
        query: vi.fn((_query, callback) => callback?.([])),
      },
    });
    vi.stubGlobal('navigator', {
      language: 'en',
      clipboard: {
        writeText: vi.fn(async () => undefined),
        readText: vi.fn(async () => 'secret-copied-pass'),
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('automatically clears sensitive copied passwords after 30 seconds', async () => {
    const { copyToClipboardSecurely } = await import('./popup');

    copyToClipboardSecurely('secret-copied-pass', true);

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('secret-copied-pass');

    // Fast-forward 30 seconds
    await vi.advanceTimersByTimeAsync(30000);

    expect(navigator.clipboard.writeText).toHaveBeenLastCalledWith('');
  });
});

describe('extension Shadow DOM badge isolation, positioning & multi-field autofill', () => {
  let capturedShadowRoot: ShadowRoot | null = null;
  let sendMessageMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    capturedShadowRoot = null;

    const origAttachShadow = Element.prototype.attachShadow;
    vi.spyOn(Element.prototype, 'attachShadow').mockImplementation(function (this: Element, init: ShadowRootInit) {
      const root = origAttachShadow.call(this, init);
      capturedShadowRoot = root;
      return root;
    });

    sendMessageMock = vi.fn((_message: unknown, callback?: (response: unknown) => void) => {
      callback?.({});
    });

    vi.stubGlobal('chrome', {
      runtime: {
        onMessage: { addListener: vi.fn() },
        sendMessage: sendMessageMock,
      },
      storage: {
        local: {
          get: vi.fn((_keys, callback) => callback?.({})),
          set: vi.fn(),
        },
      },
    });
    vi.stubGlobal('navigator', {
      language: 'tr',
      clipboard: {
        writeText: vi.fn(async () => undefined),
        readText: vi.fn(async () => ''),
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('isolates inline badges inside closed Shadow DOM with zero light-DOM style or wrapper mutation', async () => {
    document.body.innerHTML = `
      <form id="login-form">
        <div id="email-wrap"><input id="email" type="text" placeholder="E-posta adresi" /></div>
        <div id="pw-wrap"><input id="pw" type="password" placeholder="Şifre" /></div>
      </form>
    `;

    await import('./content');

    expect(capturedShadowRoot).not.toBeNull();
    expect(document.head.querySelectorAll('style')).toHaveLength(0);
    expect(document.querySelectorAll('.KalderaShield-icon-btn')).toHaveLength(0);
    expect(document.getElementById('email-wrap')!.classList.contains('KalderaShield-input-container')).toBe(false);
    expect(document.getElementById('pw-wrap')!.classList.contains('KalderaShield-input-container')).toBe(false);

    const shadowBadges = capturedShadowRoot!.querySelectorAll('.KalderaShield-icon-btn');
    expect(shadowBadges).toHaveLength(2);
    expect(capturedShadowRoot!.querySelector('.KalderaShield-icon-btn[data-target-id="email"]')).toBeTruthy();
    expect(capturedShadowRoot!.querySelector('.KalderaShield-icon-btn[data-target-id="pw"]')).toBeTruthy();

    const styleContent = capturedShadowRoot!.querySelector('style')?.textContent || '';
    expect(styleContent).toContain('all: unset !important');
    expect(styleContent).toContain('max-width: 24px !important');
  });

  it('shifts badge left of password eye toggle / right padding and hides narrow or off-viewport inputs', async () => {
    const { computeBadgePosition } = await import('./content');

    document.body.innerHTML = `
      <div id="wrap" style="position: relative;">
        <input id="pw" type="password" />
        <button id="eye" type="button" aria-label="Show password"></button>
      </div>
      <div id="padded-wrap">
        <input id="padded" type="password" style="padding-right: 44px;" />
      </div>
      <div id="narrow-wrap">
        <input id="narrow" type="password" />
      </div>
      <div id="offscreen-wrap">
        <input id="offscreen" type="password" />
      </div>
    `;

    const rectOf = (left: number, top: number, width: number, height: number): DOMRect =>
      ({
        left,
        top,
        right: left + width,
        bottom: top + height,
        width,
        height,
        x: left,
        y: top,
        toJSON: () => ({}),
      }) as DOMRect;

    const pw = document.getElementById('pw') as HTMLInputElement;
    const eye = document.getElementById('eye') as HTMLButtonElement;
    const padded = document.getElementById('padded') as HTMLInputElement;
    const narrow = document.getElementById('narrow') as HTMLInputElement;
    const offscreen = document.getElementById('offscreen') as HTMLInputElement;

    vi.spyOn(pw, 'getBoundingClientRect').mockReturnValue(rectOf(100, 120, 300, 44));
    vi.spyOn(eye, 'getBoundingClientRect').mockReturnValue(rectOf(366, 130, 24, 24));
    vi.spyOn(padded, 'getBoundingClientRect').mockReturnValue(rectOf(100, 200, 300, 44));
    vi.spyOn(narrow, 'getBoundingClientRect').mockReturnValue(rectOf(100, 280, 60, 40));
    vi.spyOn(offscreen, 'getBoundingClientRect').mockReturnValue(rectOf(100, -80, 300, 44));

    const pwPos = computeBadgePosition(pw);
    expect(pwPos.visible).toBe(true);
    // Eye starts at 366 -> badge (24px) + 6px gap => left = 336
    expect(pwPos.left).toBe(336);
    expect(pwPos.top).toBe(130);

    const paddedPos = computeBadgePosition(padded);
    expect(paddedPos.visible).toBe(true);
    // right (400) - badge (24) - padding offset (38) => 338
    expect(paddedPos.left).toBe(338);

    expect(computeBadgePosition(narrow).visible).toBe(false);
    expect(computeBadgePosition(offscreen).visible).toBe(false);
  });

  it('skips hidden/inactive-tab decoy password inputs and fills the real visible password field', async () => {
    const { fillPageCredentials } = await import('./content');

    document.body.innerHTML = `
      <div id="inactive-signup-tab" style="display: none;">
        <form id="signup-form">
          <input id="decoy-pw" type="password" />
        </form>
      </div>
      <div id="active-login-tab">
        <input id="email" type="text" placeholder="E-posta adresi" />
        <div class="field-row">
          <input id="real-pw" type="password" placeholder="Şifre" />
        </div>
      </div>
    `;

    const email = document.getElementById('email') as HTMLInputElement;
    const decoyPw = document.getElementById('decoy-pw') as HTMLInputElement;
    const realPw = document.getElementById('real-pw') as HTMLInputElement;

    fillPageCredentials(email, 'user@example.com', 'S3cret!Pass');

    expect(email.value).toBe('user@example.com');
    expect(decoyPw.value).toBe('');
    expect(realPw.value).toBe('S3cret!Pass');
  });

  it('syncs React _valueTracker, re-applies password cleared on username re-render, and refills dynamic two-step passwords', async () => {
    const { fillPageCredentials, checkAndAutofillPendingPassword } = await import('./content');

    document.body.innerHTML = `
      <form id="react-login">
        <input id="user" type="email" />
        <input id="pass" type="password" />
      </form>
    `;

    const user = document.getElementById('user') as HTMLInputElement;
    const pass = document.getElementById('pass') as HTMLInputElement;
    const userTracker = { setValue: vi.fn() };
    const passTracker = { setValue: vi.fn() };
    (user as unknown as { _valueTracker: typeof userTracker })._valueTracker = userTracker;
    (pass as unknown as { _valueTracker: typeof passTracker })._valueTracker = passTracker;

    const passEvents: string[] = [];
    pass.addEventListener('input', () => passEvents.push('input'));
    pass.addEventListener('change', () => passEvents.push('change'));

    fillPageCredentials(user, 'alice@example.com', 'ReactPass!99');
    expect(user.value).toBe('alice@example.com');
    expect(pass.value).toBe('ReactPass!99');
    expect(userTracker.setValue).toHaveBeenCalled();
    expect(passTracker.setValue).toHaveBeenCalled();
    expect(passEvents).toEqual(['input', 'change']);

    // Simulate React clearing the password field immediately after username input re-render
    pass.value = '';
    await vi.advanceTimersByTimeAsync(125);
    expect(pass.value).toBe('ReactPass!99');

    // Simulate two-step SPA flow where password mounts after username fill
    document.body.innerHTML = `
      <form id="two-step">
        <input id="step-user" type="text" placeholder="E-posta adresi" />
      </form>
    `;
    const stepUser = document.getElementById('step-user') as HTMLInputElement;
    fillPageCredentials(stepUser, 'bob@example.com', 'TwoStep!Pass');
    expect(stepUser.value).toBe('bob@example.com');

    const stepForm = document.getElementById('two-step') as HTMLFormElement;
    const dynamicPass = document.createElement('input');
    dynamicPass.type = 'password';
    const dynamicEvents: string[] = [];
    dynamicPass.addEventListener('input', () => dynamicEvents.push('input'));
    dynamicPass.addEventListener('change', () => dynamicEvents.push('change'));
    stepForm.appendChild(dynamicPass);

    checkAndAutofillPendingPassword();
    expect(dynamicPass.value).toBe('TwoStep!Pass');
    expect(dynamicEvents).toEqual(['input', 'change']);
  });

  it('detects Turkish hyphenated E-posta placeholder and associated label, and skips search bars on reverse fill', async () => {
    const { isLoginInput, fillPageCredentials } = await import('./content');

    document.body.innerHTML = `
      <input id="site-search" type="text" name="search" placeholder="Ürün ara" />
      <form id="tr-login">
        <label for="tr-mail">E-posta adresi</label>
        <input id="tr-mail" type="text" />
        <input id="tr-pass" type="password" />
      </form>
    `;

    const search = document.getElementById('site-search') as HTMLInputElement;
    const mail = document.getElementById('tr-mail') as HTMLInputElement;
    const pass = document.getElementById('tr-pass') as HTMLInputElement;

    expect(isLoginInput(search)).toBe(false);
    expect(isLoginInput(mail)).toBe(true);
    expect(isLoginInput(pass)).toBe(true);

    fillPageCredentials(pass, 'tr@example.com', 'TrPass!123');
    expect(search.value).toBe('');
    expect(mail.value).toBe('tr@example.com');
    expect(pass.value).toBe('TrPass!123');
  });

  it('background autofill_page keeps message channel open and returns blocked reasons asynchronously', async () => {
    let listener: ((request: any, sender: any, sendResponse: (res: any) => void) => boolean) | null = null;
    let activeTabUrl = 'https://evil.example.com/login';

    vi.stubGlobal('chrome', {
      runtime: {
        id: 'ext-id',
        lastError: undefined,
        onMessage: {
          addListener: vi.fn((fn) => {
            listener = fn;
          }),
        },
        sendNativeMessage: vi.fn(),
      },
      storage: {
        local: { get: vi.fn((_k, cb) => cb?.({})) },
      },
      tabs: {
        query: vi.fn((_q, cb) => {
          setTimeout(() => cb([{ id: 42, url: activeTabUrl }]), 10);
        }),
        sendMessage: vi.fn(),
        onUpdated: { addListener: vi.fn() },
        onRemoved: { addListener: vi.fn() },
      },
    });

    await import('./background');
    expect(listener).not.toBeNull();

    // 1. Domain mismatch
    const mismatchRes = vi.fn();
    const keepOpenMismatch = listener!(
      { action: 'autofill_page', username: 'u', password: 'p', targetDomain: 'bank.example.org' },
      { id: 'ext-id' },
      mismatchRes,
    );
    expect(keepOpenMismatch).toBe(true);
    expect(mismatchRes).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(15);
    expect(mismatchRes).toHaveBeenCalledWith({ status: 'blocked', reason: 'domain_mismatch' });

    // 2. Insecure HTTP
    activeTabUrl = 'http://bank.example.org/login';
    const httpRes = vi.fn();
    const keepOpenHttp = listener!(
      { action: 'autofill_page', username: 'u', password: 'p', targetDomain: 'bank.example.org' },
      { id: 'ext-id' },
      httpRes,
    );
    expect(keepOpenHttp).toBe(true);
    await vi.advanceTimersByTimeAsync(15);
    expect(httpRes).toHaveBeenCalledWith({ status: 'blocked', reason: 'insecure_connection' });
  });
});

describe('extension signup auto-save & password-change update reliability', () => {
  let capturedShadowRoot: ShadowRoot | null = null;
  let sendMessageMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    capturedShadowRoot = null;

    const origAttachShadow = Element.prototype.attachShadow;
    vi.spyOn(Element.prototype, 'attachShadow').mockImplementation(function (this: Element, init: ShadowRootInit) {
      const root = origAttachShadow.call(this, init);
      capturedShadowRoot = root;
      return root;
    });

    sendMessageMock = vi.fn((_message: unknown, callback?: (response: unknown) => void) => {
      callback?.({});
    });

    vi.stubGlobal('chrome', {
      runtime: {
        onMessage: { addListener: vi.fn() },
        sendMessage: sendMessageMock,
      },
      storage: {
        local: {
          get: vi.fn((_keys, callback) => callback?.({})),
          set: vi.fn(),
        },
      },
    });
    vi.stubGlobal('navigator', {
      language: 'tr',
      clipboard: {
        writeText: vi.fn(async () => undefined),
        readText: vi.fn(async () => ''),
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('allows same-site subdomain redirects, blocks downgrades/cross-site, guards onUpdated, and keeps pending on vault_locked', async () => {
    let messageListener: ((request: any, sender: any, sendResponse: (res: any) => void) => boolean) | null = null;
    let updatedListener: ((tabId: number, changeInfo: any, tab: any) => void) | null = null;
    let nativeResponse: any = { error: 'vault_locked' };

    vi.stubGlobal('chrome', {
      runtime: {
        id: 'ext-id',
        lastError: undefined,
        onMessage: {
          addListener: vi.fn((fn) => {
            messageListener = fn;
          }),
        },
        sendNativeMessage: vi.fn((_host, _msg, cb) => {
          setTimeout(() => cb(nativeResponse), 5);
        }),
      },
      storage: {
        local: { get: vi.fn((_k, cb) => cb?.({})) },
      },
      tabs: {
        query: vi.fn(),
        sendMessage: vi.fn(),
        onUpdated: {
          addListener: vi.fn((fn) => {
            updatedListener = fn;
          }),
        },
        onRemoved: { addListener: vi.fn() },
      },
    });

    const bg = await import('./background');
    expect(bg.isSameSiteForPendingCredential('https://auth.example.com/login', 'https://www.example.com/home')).toBe(true);
    expect(bg.isSameSiteForPendingCredential('https://auth.example.com/login', 'http://www.example.com/home')).toBe(false);
    expect(bg.isSameSiteForPendingCredential('https://auth.example.com/login', 'https://evil.com/home')).toBe(false);

    // 1. Draft on example.com must NOT leak when navigating to evil.com
    messageListener!(
      { action: 'update_draft_credential', credential: { username: 'a@example.com', password: 'DraftPassword!1' } },
      { id: 'ext-id', tab: { id: 7, url: 'https://auth.example.com/signup' } },
      vi.fn(),
    );
    updatedListener!(7, { status: 'loading', url: 'https://evil.com/' }, { id: 7, url: 'https://evil.com/' });

    const leakedRes = vi.fn();
    messageListener!(
      { action: 'get_pending_credential' },
      { id: 'ext-id', tab: { id: 7, url: 'https://evil.com/' } },
      leakedRes,
    );
    expect(leakedRes).toHaveBeenCalledWith({ credential: null });

    // 2. Explicit submit clears draft so onUpdated does not overwrite pending credential
    messageListener!(
      { action: 'update_draft_credential', credential: { username: 'stale@example.com', password: 'StalePassword!1' } },
      { id: 'ext-id', tab: { id: 9, url: 'https://auth.example.com/login' } },
      vi.fn(),
    );
    messageListener!(
      { action: 'set_pending_credential', credential: { username: 'real@example.com', password: 'RealPassword!2' } },
      { id: 'ext-id', tab: { id: 9, url: 'https://auth.example.com/login' } },
      vi.fn(),
    );
    updatedListener!(9, { status: 'loading', url: 'https://www.example.com/dashboard' }, { id: 9, url: 'https://www.example.com/dashboard' });

    const subDomainRes = vi.fn();
    messageListener!(
      { action: 'get_pending_credential' },
      { id: 'ext-id', tab: { id: 9, url: 'https://www.example.com/dashboard' } },
      subDomainRes,
    );
    expect(subDomainRes).toHaveBeenCalledWith({
      credential: { username: 'real@example.com', password: 'RealPassword!2' },
    });

    // 3. save_new_credential returning vault_locked must NOT wipe pending credential
    const lockedSaveRes = vi.fn();
    messageListener!(
      { action: 'save_new_credential', credential: { username: 'real@example.com', password: 'RealPassword!2', url: 'https://auth.example.com/login' } },
      { id: 'ext-id', tab: { id: 9, url: 'https://www.example.com/dashboard' } },
      lockedSaveRes,
    );
    await vi.advanceTimersByTimeAsync(10);
    expect(lockedSaveRes).toHaveBeenCalledWith({ error: 'vault_locked' });

    const stillPendingRes = vi.fn();
    messageListener!(
      { action: 'get_pending_credential' },
      { id: 'ext-id', tab: { id: 9, url: 'https://www.example.com/dashboard' } },
      stillPendingRes,
    );
    expect(stillPendingRes).toHaveBeenCalledWith({
      credential: { username: 'real@example.com', password: 'RealPassword!2' },
    });

    // 4. Successful save clears pending credential
    nativeResponse = { status: 'ok' };
    const okSaveRes = vi.fn();
    messageListener!(
      { action: 'save_new_credential', credential: { username: 'real@example.com', password: 'RealPassword!2', url: 'https://auth.example.com/login' } },
      { id: 'ext-id', tab: { id: 9, url: 'https://www.example.com/dashboard' } },
      okSaveRes,
    );
    await vi.advanceTimersByTimeAsync(10);
    expect(okSaveRes).toHaveBeenCalledWith({ status: 'ok' });

    const clearedRes = vi.fn();
    messageListener!(
      { action: 'get_pending_credential' },
      { id: 'ext-id', tab: { id: 9, url: 'https://www.example.com/dashboard' } },
      clearedRes,
    );
    expect(clearedRes).toHaveBeenCalledWith({ credential: null });
  });

  it('ignores personal-info signup fields, blocks mismatched confirm passwords, and captures matching Enter submit on non-form SPA', async () => {
    let storedPending: unknown = null;

    sendMessageMock.mockImplementation((msg: { action?: string; credential?: unknown }, cb?: (res: unknown) => void) => {
      if (msg.action === 'set_pending_credential') {
        storedPending = msg.credential;
        cb?.({ status: 'ok' });
        return;
      }
      if (msg.action === 'get_pending_credential') {
        cb?.({ credential: storedPending });
        return;
      }
      if (msg.action === 'query_credentials') {
        cb?.({ locked: false, credentials: [] });
        return;
      }
      cb?.({ status: 'ok' });
    });

    document.body.innerHTML = `
      <div id="spa-signup-card">
        <input id="fname" type="text" name="first_name" placeholder="Ad" value="Ahmet" />
        <input id="lname" type="text" name="last_name" placeholder="Soyad" value="Yılmaz" />
        <input id="signup-email" type="text" placeholder="E-posta adresi" value="ahmet@example.com" />
        <input id="signup-pw" type="password" name="new_password" autocomplete="new-password" value="StrongPass!1" />
        <input id="signup-pw2" type="password" name="confirm_password" placeholder="Şifre Tekrar" value="Different!9" />
        <button id="signup-btn" type="button">Hesap Oluştur</button>
      </div>
    `;

    await import('./content');

    const pw2 = document.getElementById('signup-pw2') as HTMLInputElement;
    // Mismatched confirm password -> must NOT save pending credential
    pw2.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(storedPending).toBeNull();

    // Fix confirm password so both match -> Enter submit captures email (not first/last name)
    pw2.value = 'StrongPass!1';
    pw2.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(storedPending).toEqual(
      expect.objectContaining({
        username: 'ahmet@example.com',
        password: 'StrongPass!1',
      }),
    );

    await vi.advanceTimersByTimeAsync(1300);
    expect(capturedShadowRoot!.querySelector('.KalderaShield-banner-btn-save')).toBeTruthy();
  });

  it('does not show a misleading Save banner when vault is locked during evaluation', async () => {
    sendMessageMock.mockImplementation((msg: { action?: string }, cb?: (res: unknown) => void) => {
      if (msg.action === 'get_pending_credential') {
        cb?.({ credential: { username: 'alice@example.com', password: 'SomePassword!1', url: window.location.href } });
        return;
      }
      if (msg.action === 'query_credentials') {
        cb?.({ locked: true, credentials: [] });
        return;
      }
      cb?.({ status: 'ok' });
    });

    await import('./content');
    await vi.advanceTimersByTimeAsync(1000);

    expect(capturedShadowRoot?.querySelector('.KalderaShield-banner') ?? null).toBeNull();
    expect(sendMessageMock).not.toHaveBeenCalledWith(
      expect.objectContaining({ action: 'clear_pending_credential' }),
      expect.any(Function),
    );
  });

  it('pre-selects last autofilled account on username-less non-form password change and ignores hidden inactive-tab inputs', async () => {
    let storedPending: unknown = null;

    sendMessageMock.mockImplementation((msg: { action?: string; credential?: unknown }, cb?: (res: unknown) => void) => {
      if (msg.action === 'set_pending_credential') {
        storedPending = msg.credential;
        cb?.({ status: 'ok' });
        return;
      }
      if (msg.action === 'get_pending_credential') {
        cb?.({ credential: storedPending });
        return;
      }
      if (msg.action === 'query_credentials') {
        cb?.({
          locked: false,
          credentials: [
            { id: 'acc-1', title: 'Site Personal', username: 'personal@example.com', password: 'OldPersonal!1', url: window.location.href },
            { id: 'acc-2', title: 'Site Work', username: 'work@example.com', password: 'OldWork!1', url: window.location.href },
          ],
        });
        return;
      }
      cb?.({ status: 'ok', updated: true });
    });

    document.body.innerHTML = `
      <div id="inactive-tab" style="display: none;">
        <input id="hidden-pw" type="password" value="DecoyHidden!9" />
      </div>
      <div id="login-card">
        <input id="login-user" type="email" />
        <input id="login-pw" type="password" />
      </div>
    `;

    const { fillPageCredentials } = await import('./content');
    const loginUser = document.getElementById('login-user') as HTMLInputElement;
    fillPageCredentials(loginUser, 'work@example.com', 'OldWork!1');

    // Now simulate navigating inside SPA to a username-less change-password card (no <form>)
    document.body.innerHTML = `
      <div id="inactive-tab" style="display: none;">
        <input id="hidden-pw" type="password" value="DecoyHidden!9" />
      </div>
      <div id="change-pw-card">
        <input id="cur-pw" type="password" autocomplete="current-password" value="OldWork!1" />
        <input id="new-pw" type="password" autocomplete="new-password" value="RotatedWork!2026" />
        <div class="actions">
          <button id="save-pw-btn" type="button">Şifreyi Kaydet</button>
        </div>
      </div>
    `;

    const saveBtn = document.getElementById('save-pw-btn') as HTMLButtonElement;
    saveBtn.click();

    expect(storedPending).toEqual(
      expect.objectContaining({
        username: 'work@example.com',
        password: 'RotatedWork!2026',
      }),
    );

    await vi.advanceTimersByTimeAsync(1300);
    const updateBtn = capturedShadowRoot!.querySelector('.KalderaShield-banner-btn-update') as HTMLButtonElement;
    expect(updateBtn).toBeTruthy();
    const bannerDesc = capturedShadowRoot!.querySelector('.KalderaShield-banner-desc')?.textContent || '';
    expect(bannerDesc).toContain('Site Work');
    expect(bannerDesc).toContain('work@example.com');
  });
});

