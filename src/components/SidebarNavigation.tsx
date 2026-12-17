import { Clock, HeartHandshake, KeyRound, Lock, Plus, Settings, ShieldCheck, Trash2 } from 'lucide-react';

import { useLanguage } from '../i18n/LanguageContext';
import { APP_NAME } from '../lib/branding';
import type { ActiveTab } from '../types';
// Same raster as the lock screen logo. It used to import src-tauri/icons/icon.png
// directly, which meant this surface tracked the desktop bundle while the lock
// screen tracked assets/ -- two files for one mark, so they drifted apart.
import KalderaShieldLogo from '../../assets/KalderaShield-app-icon.png';

interface SidebarNavigationProps {
  activeTab: ActiveTab;
  isOpen: boolean;
  trashCount: number;
  onTabChange: (tab: ActiveTab) => void;
  onLock: () => void;
  onNewItem?: () => void;
}

function getNavButtonClass(activeTab: ActiveTab, tab: ActiveTab): string {
  return `relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-sm font-semibold transition-all focus:outline-none cursor-pointer ${
    activeTab === tab
      ? 'bg-brand-primary/12 text-brand-primary border-brand-primary/25 before:absolute before:left-0 before:top-2 before:bottom-2 before:w-1 before:rounded-r-full before:bg-brand-primary'
      : 'text-on-surface-variant border-transparent hover:bg-surface-high/70 hover:text-on-surface'
  }`;
}

export default function SidebarNavigation({
  activeTab,
  isOpen,
  trashCount,
  onTabChange,
  onLock,
  onNewItem,
}: SidebarNavigationProps) {
  const { t } = useLanguage();

  return (
    <aside
      className={`fixed left-0 top-0 h-full w-[256px] lg:w-[240px] bg-surface-lowest border-r border-outline-variant/15 flex flex-col px-3.5 pb-4 safe-sidebar safe-bottom z-50 shadow-2xl shadow-black/40 lg:shadow-none transition-transform duration-300 ${
        isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      }`}
    >
      <div className="mb-4 px-1.5 flex items-center gap-3 shrink-0">
        <div className="w-9 h-9 rounded-xl bg-brand-primary/10 border border-brand-primary/25 flex items-center justify-center shadow-inner overflow-hidden shrink-0">
          <img src={KalderaShieldLogo} alt="KalderaShield Logo" className="w-7 h-7 object-contain" />
        </div>
        <div className="min-w-0">
          <h1 className="font-display text-[18px] font-extrabold text-on-surface leading-tight tracking-tight truncate">{APP_NAME}</h1>
          <p className="text-[10px] text-brand-primary/90 uppercase tracking-widest font-mono font-semibold truncate">{t('nav.localFirst')}</p>
        </div>
      </div>

      {onNewItem && (
        <button
          type="button"
          data-testid="sidebar-new-item-button"
          onClick={onNewItem}
          className="mb-4 w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-brand-primary text-brand-on-primary font-bold text-xs shadow-lg shadow-brand-primary/20 hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span className="truncate">{t('dashboard.quick.newItem.title')}</span>
        </button>
      )}

      <nav className="flex-1 min-h-0 space-y-1 overflow-y-auto scrollbar-hide pr-0.5">
        <button
          data-testid="nav-vault-button"
          onClick={() => onTabChange('vault')}
          className={getNavButtonClass(activeTab, 'vault')}
        >
          <Lock className="w-4 h-4 shrink-0" />
          <span>{t('nav.vault')}</span>
        </button>

        <button
          data-testid="nav-audit-button"
          onClick={() => onTabChange('audit')}
          className={getNavButtonClass(activeTab, 'audit')}
        >
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>{t('nav.audit')}</span>
        </button>

        <button
          data-testid="nav-generator-button"
          onClick={() => onTabChange('generator')}
          className={getNavButtonClass(activeTab, 'generator')}
        >
          <KeyRound className="w-4 h-4 shrink-0" />
          <span>{t('nav.generator')}</span>
        </button>

        <button
          data-testid="nav-settings-button"
          onClick={() => onTabChange('settings')}
          className={getNavButtonClass(activeTab, 'settings')}
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span>{t('nav.settings')}</span>
        </button>

        <button
          data-testid="nav-trash-button"
          onClick={() => onTabChange('trash')}
          className={`relative w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-sm font-semibold transition-all focus:outline-none cursor-pointer ${
            activeTab === 'trash'
              ? 'bg-brand-primary/12 text-brand-primary border-brand-primary/25 before:absolute before:left-0 before:top-2 before:bottom-2 before:w-1 before:rounded-r-full before:bg-brand-primary'
              : 'text-on-surface-variant border-transparent hover:bg-surface-high/70 hover:text-on-surface'
          }`}
        >
          <div className="flex items-center gap-3">
            <Trash2 className="w-4 h-4 shrink-0" />
            <span>{t('nav.trash')}</span>
          </div>
          {trashCount > 0 && (
            <span className="px-2 py-0.5 text-[10px] rounded-full bg-brand-error/15 text-brand-error font-mono font-bold tabular-nums">
              {trashCount}
            </span>
          )}
        </button>
      </nav>

      <div className="mt-auto shrink-0 pt-3 border-t border-outline-variant/15 space-y-2">
        <button
          data-testid="nav-donate-button"
          onClick={() => onTabChange('donate')}
          className={`relative w-full flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all focus:outline-none cursor-pointer ${
            activeTab === 'donate'
              ? 'bg-brand-primary/12 text-brand-primary border-brand-primary/25 before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-1 before:rounded-r-full before:bg-brand-primary'
              : 'text-on-surface-variant/85 border-transparent hover:bg-surface-high/70 hover:text-on-surface'
          }`}
        >
          <HeartHandshake className="w-3.5 h-3.5 shrink-0" />
          <span>{t('nav.donate')}</span>
        </button>

        <div className="flex items-center justify-between px-3 py-2 text-on-surface-variant text-xs surface-card rounded-xl">
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-brand-primary shrink-0" />
            <span className="font-medium">{t('nav.systemHealth')}</span>
          </div>
          <div className="w-2 h-2 rounded-full bg-brand-primary security-pulse" />
        </div>

        <button
          data-testid="lock-vault-button"
          onClick={onLock}
          className="w-full flex items-center justify-between gap-2 bg-surface-low border border-outline-variant/20 text-on-surface px-3 py-2.5 rounded-xl font-bold text-xs hover:bg-surface-high hover:border-outline-variant/35 transition-all cursor-pointer mb-[max(env(safe-area-inset-bottom),0px)]"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Lock className="w-4 h-4 shrink-0" />
            <span className="truncate">{t('nav.lockVault')}</span>
          </span>
          <kbd className="hidden lg:inline-flex items-center shrink-0 whitespace-nowrap px-1.5 py-0.5 text-[10px] font-mono font-medium text-on-surface-variant bg-surface-lowest border border-outline-variant/25 rounded">
            Ctrl L
          </kbd>
        </button>
      </div>
    </aside>
  );
}
