/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Flame, GlobeLock, Languages, Leaf } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { APP_NAME } from '../../lib/branding';
import { supportedLanguages, languageLabels, languageFlags, type LanguageCode } from '../../i18n/translations';
import KalderaShieldLogo from '../../../assets/KalderaShield-app-icon.png';

export function LockScreenHeader() {
  const { language, setLanguage, t } = useLanguage();
  const { themePalette, setThemePalette } = useTheme();

  return (
    <header className="w-full flex items-center justify-between gap-2 py-1.5 sm:py-3 z-50 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-brand-primary/10 border border-brand-primary/25 flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
          <img src={KalderaShieldLogo} alt="KalderaShield Logo" className="w-6 h-6 sm:w-7 sm:h-7 object-contain" />
        </div>
        <div className="min-w-0">
          <span className="block font-display text-sm sm:text-base font-extrabold tracking-tight text-on-surface leading-none truncate">
            {APP_NAME}
          </span>
          <span className="hidden sm:block text-[9px] font-mono font-semibold text-brand-primary/90 tracking-widest uppercase mt-0.5 truncate">
            {t('nav.localFirst')}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
        <div
          role="group"
          aria-label={t('settings.theme.paletteLabel')}
          className="inline-flex items-center gap-1 bg-surface-low/80 backdrop-blur-md rounded-xl p-1 border border-outline-variant/20"
        >
          <button
            type="button"
            data-testid="lock-palette-orange"
            onClick={() => setThemePalette('orange')}
            aria-pressed={themePalette === 'orange'}
            title={t('settings.theme.paletteOrange')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
              themePalette === 'orange'
                ? 'bg-brand-primary text-brand-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-high/60'
            }`}
          >
            <Flame className="w-3 h-3 shrink-0" />
            <span className="hidden sm:inline">Caldera</span>
          </button>
          <button
            type="button"
            data-testid="lock-palette-emerald"
            onClick={() => setThemePalette('emerald')}
            aria-pressed={themePalette === 'emerald'}
            title={t('settings.theme.paletteEmerald')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
              themePalette === 'emerald'
                ? 'bg-brand-primary text-brand-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-high/60'
            }`}
          >
            <Leaf className="w-3 h-3 shrink-0" />
            <span className="hidden sm:inline">Emerald</span>
          </button>
        </div>

        <div className="hidden md:inline-flex items-center gap-1.5 bg-surface-low/80 backdrop-blur-md rounded-xl px-3 py-1.5 border border-outline-variant/20 text-[11px] font-mono text-on-surface-variant">
          <span className="w-1.5 h-1.5 rounded-full bg-brand-tertiary animate-pulse" />
          <GlobeLock className="w-3.5 h-3.5 text-brand-tertiary" />
          <span>{t('lock.badge.offline', '%100 Çevrimdışı')}</span>
        </div>

        <div className="flex items-center gap-1.5 bg-surface-low/80 backdrop-blur-md rounded-xl px-2 sm:px-3 py-1 sm:py-1.5 border border-outline-variant/20">
          <Languages className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-brand-primary shrink-0" />
          <select
            data-testid="lock-language-select"
            value={language}
            onChange={(e) => setLanguage(e.target.value as LanguageCode)}
            className="bg-transparent text-[11px] sm:text-xs font-bold text-on-surface focus:outline-none cursor-pointer pr-0.5 sm:pr-1"
          >
            {supportedLanguages.map((code) => (
              <option key={code} value={code} className="bg-surface-lowest text-on-surface">
                {languageFlags[code]}  {languageLabels[code]}
              </option>
            ))}
          </select>
        </div>
      </div>
    </header>
  );
}
