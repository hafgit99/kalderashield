/**
 * @file setup.ts
 * @description Global Vitest setup.
 *
 * The UI language now follows the system language on first launch. jsdom
 * reports `en-US`, which would silently switch every existing test that
 * asserts Turkish copy to English. Pin the test environment to Turkish so
 * suites stay deterministic; tests that exercise detection override
 * `navigator.language(s)` themselves.
 *
 * @license SPDX-License-Identifier: Apache-2.0
 */

if (typeof navigator !== 'undefined') {
  Object.defineProperty(navigator, 'language', { value: 'tr-TR', configurable: true });
  Object.defineProperty(navigator, 'languages', { value: ['tr-TR'], configurable: true });
}
