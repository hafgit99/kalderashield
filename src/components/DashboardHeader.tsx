import { Flame, Leaf, Lock, ShieldCheck } from 'lucide-react';

import { useTheme } from '../context/ThemeContext';
import { APP_NAME } from '../lib/branding';
import { useLanguage } from '../i18n/LanguageContext';

interface DashboardHeaderProps {
  profileName: string;
  onOpenProfile: () => void;
  onLock: () => void;
}

export default function DashboardHeader({ profileName, onOpenProfile, onLock }: DashboardHeaderProps) {
  const { t } = useLanguage();
  const { themePalette, setThemePalette } = useTheme();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline-variant/15 pb-3.5 sm:pb-4">
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-on-surface flex flex-wrap items-center gap-x-2 gap-y-0.5 tracking-tight">
            <span>{t('dashboard.title')}</span>
            <span className="text-brand-primary">{APP_NAME}</span>
          </h2>
          <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-tertiary/10 border border-brand-tertiary/25 text-[10px] font-mono font-semibold text-brand-tertiary">
            <ShieldCheck className="w-3 h-3 shrink-0" />
            <span>ML-KEM-768 · Local-Only</span>
          </span>
        </div>
        <p className="hidden sm:block text-on-surface-variant text-xs">
          {t('dashboard.subtitle')}
        </p>
      </div>
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        <div
          role="group"
          aria-label={t('settings.theme.paletteLabel')}
          className="hidden sm:inline-flex items-center gap-0.5 bg-surface-low/80 p-1 rounded-xl border border-outline-variant/20"
        >
          <button
            type="button"
            data-testid="dashboard-palette-orange"
            onClick={() => setThemePalette('orange')}
            aria-pressed={themePalette === 'orange'}
            title={t('settings.theme.paletteOrange')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold transition-all cursor-pointer ${
              themePalette === 'orange'
                ? 'bg-brand-primary text-brand-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-high/60'
            }`}
          >
            <Flame className="w-3 h-3 shrink-0" />
            <span className="hidden xl:inline">Caldera</span>
          </button>
          <button
            type="button"
            data-testid="dashboard-palette-emerald"
            onClick={() => setThemePalette('emerald')}
            aria-pressed={themePalette === 'emerald'}
            title={t('settings.theme.paletteEmerald')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold transition-all cursor-pointer ${
              themePalette === 'emerald'
                ? 'bg-brand-primary text-brand-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-high/60'
            }`}
          >
            <Leaf className="w-3 h-3 shrink-0" />
            <span className="hidden xl:inline">Emerald</span>
          </button>
        </div>

        <div className="text-right hidden sm:block">
          <p className="text-xs text-on-surface font-semibold leading-tight">{profileName}</p>
          <p className="text-[11px] text-on-surface-variant">{t('dashboard.autoLock')}</p>
        </div>
        <button
          type="button"
          data-testid="dashboard-lock-button"
          onClick={onLock}
          className="lg:hidden w-9 h-9 rounded-lg bg-brand-error/10 border border-brand-error/25 flex items-center justify-center text-brand-error hover:bg-brand-error/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-error/40 active:scale-95 transition-all cursor-pointer"
          title={t('nav.lockVault')}
          aria-label={t('nav.lockVault')}
        >
          <Lock className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onOpenProfile}
          className="w-9 h-9 rounded-xl bg-brand-primary/15 border border-brand-primary/30 flex items-center justify-center text-brand-primary text-sm font-bold font-display select-none cursor-pointer hover:bg-brand-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40 active:scale-95 transition-all"
        >
          {profileName.charAt(0).toUpperCase()}
        </button>
      </div>
    </div>
  );
}
