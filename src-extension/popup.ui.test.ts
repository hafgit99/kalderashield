import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { supportedExtensionLanguages } from './i18n';

const extDir = path.resolve(__dirname);
const popupHtml = fs.readFileSync(path.join(extDir, 'popup.html'), 'utf8');
const popupTs = fs.readFileSync(path.join(extDir, 'popup.ts'), 'utf8');
const stylesCss = fs.readFileSync(path.join(extDir, 'styles.css'), 'utf8');

describe('extension popup UI hygiene and structure', () => {
  it('contains all required interactive element IDs and all 12 locale options', () => {
    const requiredIds = [
      'passkeyToggleBtn',
      'passkeyToggleText',
      'autoSubmitBtn',
      'autoSubmitText',
      'langSelect',
      'paletteToggle',
      'themeToggle',
      'phishingBanner',
      'phishingText',
      'searchWrapper',
      'searchInput',
      'searchClearBtn',
      'mainContent',
      'lockedScreen',
      'lockedTitle',
      'lockedDesc',
      'focusAppBtn',
      'focusAppBtnText',
      'credentialList',
      'toast',
      'toastMessage',
    ];
    for (const id of requiredIds) {
      expect(popupHtml).toContain(`id="${id}"`);
    }
    for (const lang of supportedExtensionLanguages) {
      expect(popupHtml).toContain(`<option value="${lang}">${lang.toUpperCase()}</option>`);
    }
  });

  it('uses no inline style attributes in popup.html and no innerHTML assignments in popup.ts', () => {
    expect(popupHtml).not.toMatch(/\sstyle\s*=\s*["']/i);
    expect(popupTs).not.toMatch(/\.innerHTML\s*=/);
    expect(popupTs).not.toMatch(/\.style\.cssText\s*=/);
  });

  it('places feature toggles in a dedicated 2-column grid outside the top header to prevent overflow', () => {
    expect(popupHtml).toContain('class="popup-header"');
    expect(popupHtml).toContain('class="controls-bar"');
    expect(stylesCss).toMatch(/\.controls-bar\s*\{[\s\S]*grid-template-columns:\s*1fr\s+1fr/);
    expect(stylesCss).toMatch(/\[dir="rtl"\]/);
    expect(stylesCss).toContain('--ext-accent: #ff6b2b');
    expect(stylesCss).toContain('body.palette-emerald');
  });
});
