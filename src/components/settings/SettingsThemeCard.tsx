import { Palette, Check, Moon, Sun, Monitor } from 'lucide-react';
import { useTheme, type ThemeMode, type ThemePalette, type UiScale } from '../../context/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';

export function SettingsThemeCard() {
  const { themeMode, themePalette, uiScale, setThemeMode, setThemePalette, setUiScale } = useTheme();
  const { t } = useLanguage();

  const modes: { key: ThemeMode; icon: typeof Moon; label: string }[] = [
    { key: 'dark', icon: Moon, label: t('settings.theme.modeDark', 'Dark') },
    { key: 'light', icon: Sun, label: t('settings.theme.modeLight', 'Light') },
  ];

  const palettes: { key: ThemePalette; colorClass: string; nameKey: TranslationKey }[] = [
    { key: 'orange', colorClass: 'bg-[#ff6b2b] border-orange-300', nameKey: 'settings.theme.paletteOrange' },
    { key: 'emerald', colorClass: 'bg-emerald-500 border-emerald-400', nameKey: 'settings.theme.paletteEmerald' },
    { key: 'blue', colorClass: 'bg-sky-500 border-sky-400', nameKey: 'settings.theme.paletteBlue' },
    { key: 'purple', colorClass: 'bg-purple-500 border-purple-400', nameKey: 'settings.theme.palettePurple' },
    { key: 'red', colorClass: 'bg-red-500 border-red-400', nameKey: 'settings.theme.paletteRed' },
  ];

  const scales: { value: UiScale; labelKey: TranslationKey }[] = [
    { value: 90, labelKey: 'settings.theme.scale90' },
    { value: 100, labelKey: 'settings.theme.scale100' },
    { value: 110, labelKey: 'settings.theme.scale110' },
    { value: 125, labelKey: 'settings.theme.scale125' },
  ];

  return (
    <section
      data-testid="theme-settings-card"
      className="glass-panel p-4 sm:p-6 rounded-2xl border border-outline-variant/15 space-y-4 sm:space-y-5"
    >
      <div className="space-y-1.5">
        <h3 className="font-bold text-sm text-on-surface uppercase tracking-wider flex items-center gap-2">
          <Palette className="w-4 h-4 text-brand-primary" />
          <span>{t('settings.theme.title')}</span>
        </h3>
        <p className="text-xs text-on-surface-variant leading-relaxed">
          {t('settings.theme.description')}
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-2">
          <span className="block text-[11px] font-bold text-on-surface-variant uppercase tracking-wide">
            {t('settings.theme.modeLabel', 'Theme Mode')}
          </span>
          <div className="inline-flex bg-surface-low p-1 rounded-xl border border-outline-variant/20 gap-1">
            {modes.map((mode) => {
              const Icon = mode.icon;
              const isActive = themeMode === mode.key;
              return (
                <button
                  key={mode.key}
                  type="button"
                  data-testid={`theme-mode-${mode.key}`}
                  onClick={() => setThemeMode(mode.key)}
                  aria-pressed={isActive}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-brand-primary text-brand-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-high/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-[11px] font-bold text-on-surface-variant uppercase tracking-wide">
            {t('settings.theme.paletteLabel')}
          </span>
          <div className="flex flex-wrap items-center gap-3 py-1">
            {palettes.map((palette) => {
              const isActive = themePalette === palette.key;
              return (
                <button
                  key={palette.key}
                  type="button"
                  data-testid={`theme-palette-${palette.key}`}
                  onClick={() => setThemePalette(palette.key)}
                  title={t(palette.nameKey)}
                  className={`w-8 h-8 rounded-full cursor-pointer flex items-center justify-center border-2 transition-all relative hover:scale-110 active:scale-95 ${palette.colorClass} ${
                    isActive
                      ? 'ring-2 ring-brand-primary ring-offset-2 ring-offset-surface-low scale-105 border-white'
                      : 'border-transparent opacity-80 hover:opacity-100'
                  }`}
                >
                  {isActive && <Check className="w-4 h-4 text-white drop-shadow-md" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Desktop-only UI Scale selector (mobile < 1024px remains unaffected) */}
      <div
        data-testid="ui-scale-section"
        className="hidden lg:block pt-4 border-t border-outline-variant/15 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <span className="flex items-center gap-1.5 text-[11px] font-bold text-on-surface-variant uppercase tracking-wide">
              <Monitor className="w-3.5 h-3.5 text-brand-primary" />
              <span>{t('settings.theme.scaleLabel', 'Interface Scale')}</span>
            </span>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {t('settings.theme.scaleHint')}
            </p>
          </div>
          <span className="shrink-0 text-[10px] font-mono text-on-surface-variant bg-surface-low border border-outline-variant/20 px-2 py-1 rounded-md">
            Ctrl + / − / 0
          </span>
        </div>

        <div className="grid grid-cols-4 bg-surface-low p-1 rounded-xl border border-outline-variant/20 gap-1">
          {scales.map((scale) => {
            const isActive = uiScale === scale.value;
            return (
              <button
                key={scale.value}
                type="button"
                data-testid={`ui-scale-${scale.value}`}
                onClick={() => setUiScale(scale.value)}
                aria-pressed={isActive}
                className={`flex flex-col items-center justify-center py-2 px-2 rounded-lg transition-all cursor-pointer ${
                  isActive
                    ? 'bg-brand-primary text-brand-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-high/60'
                }`}
              >
                <span className="text-xs font-bold font-mono">{scale.value}%</span>
                <span className="text-[10px] opacity-90 truncate max-w-full">
                  {t(scale.labelKey)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
