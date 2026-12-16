import { useSyncExternalStore } from 'react';
import { AlertTriangle, Fingerprint } from 'lucide-react';

import { useLanguage } from '../i18n/LanguageContext';
import {
  formatArgon2MemoryComparison,
  getArgon2DegradationInfo,
  subscribeArgon2Degradation,
} from '../lib/argon2id';

interface CryptoShieldPanelProps {
  compact?: boolean;
}

export default function CryptoShieldPanel({ compact = false }: CryptoShieldPanelProps) {
  const { t } = useLanguage();

  // D2: Surface KDF memory degradation to the user instead of logging it silently.
  const degradation = useSyncExternalStore(subscribeArgon2Degradation, getArgon2DegradationInfo);

  const degradationAlert = degradation ? (
    <div
      role="alert"
      className="mt-3 rounded-lg border border-brand-secondary/35 bg-brand-secondary/10 p-3 text-xs text-on-surface-variant leading-relaxed"
    >
      <div className="flex items-center gap-1.5 font-bold text-brand-secondary">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        <span>{t('dashboard.crypto.degradedTitle')}</span>
      </div>
      <p className="mt-1">{t('dashboard.crypto.degradedDesc')}</p>
      <div className="mt-2 flex items-center justify-between font-mono text-[11px]">
        <span>
          Argon2id: {formatArgon2MemoryComparison(degradation)}
        </span>
        <span className={degradation.writeBlocked ? 'font-bold text-brand-error' : 'font-bold text-brand-secondary'}>
          {degradation.writeBlocked
            ? t('dashboard.crypto.degradedWritesBlocked')
            : t('dashboard.crypto.degradedReducedSecurity')}
        </span>
      </div>
    </div>
  ) : null;

  if (compact) {
    return (
      <div className="surface-card rounded-xl px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2 text-on-surface-variant font-medium">
            <Fingerprint className="w-3.5 h-3.5 text-brand-primary shrink-0" />
            <span className="font-semibold text-on-surface">{t('dashboard.crypto.title')}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
            <span className="text-brand-primary bg-brand-primary/10 px-2 py-0.5 rounded border border-brand-primary/20 font-semibold">
              {t('dashboard.crypto.engineValue')}
            </span>
            <span className="text-brand-tertiary bg-brand-tertiary/10 px-2 py-0.5 rounded border border-brand-tertiary/20 font-semibold">
              {t('dashboard.crypto.clientSecurityValue')}
            </span>
            <span className="text-brand-secondary bg-brand-secondary/10 px-2 py-0.5 rounded border border-brand-secondary/20 font-semibold">
              {t('dashboard.crypto.hashDepthValue')}
            </span>
            <span
              data-testid="crypto-pq-badge"
              className="text-brand-primary bg-brand-primary/10 px-2 py-0.5 rounded border border-brand-primary/25 font-semibold"
            >
              {t('dashboard.crypto.pqValue')}
            </span>
          </div>
        </div>
        {degradationAlert}
      </div>
    );
  }

  return (
    <div className="surface-panel surface-panel-highlight rounded-2xl p-5 flex flex-col justify-between gap-4 h-full">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between border-b border-outline-variant/15 pb-3 gap-2">
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-on-surface flex items-center gap-2 min-w-0">
            <Fingerprint className="w-4 h-4 text-brand-primary shrink-0" />
            <span>{t('dashboard.crypto.title')}</span>
          </h3>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-brand-tertiary font-mono shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-tertiary animate-pulse" />
            <span>{t('dashboard.crypto.statusActive')}</span>
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:gap-2.5 text-xs text-on-surface-variant">
          <div className="rounded-xl bg-surface-low/80 border border-outline-variant/15 p-2.5 sm:p-3 space-y-1.5 min-w-0">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant leading-tight">
              {t('dashboard.crypto.engine')}
            </span>
            <span className="inline-block max-w-full break-words leading-snug font-mono text-[10px] sm:text-[11px] text-brand-primary bg-brand-primary/10 px-2 py-0.5 rounded-md border border-brand-primary/25 font-bold">
              {t('dashboard.crypto.engineValue')}
            </span>
          </div>

          <div className="rounded-xl bg-surface-low/80 border border-outline-variant/15 p-2.5 sm:p-3 space-y-1.5 min-w-0">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant leading-tight">
              {t('dashboard.crypto.clientSecurity')}
            </span>
            <span className="inline-block max-w-full break-words leading-snug font-mono text-[10px] sm:text-[11px] text-brand-tertiary bg-brand-tertiary/10 px-2 py-0.5 rounded-md border border-brand-tertiary/25 font-bold">
              {t('dashboard.crypto.clientSecurityValue')}
            </span>
          </div>

          <div className="rounded-xl bg-surface-low/80 border border-outline-variant/15 p-2.5 sm:p-3 space-y-1.5 min-w-0">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant leading-tight">
              {t('dashboard.crypto.hashDepth')}
            </span>
            <span className="inline-block max-w-full break-words leading-snug font-mono text-[10px] sm:text-[11px] text-brand-secondary bg-brand-secondary/10 px-2 py-0.5 rounded-md border border-brand-secondary/25 font-bold">
              {t('dashboard.crypto.hashDepthValue')}
            </span>
          </div>

          <div className="rounded-xl bg-surface-low/80 border border-outline-variant/15 p-2.5 sm:p-3 space-y-1.5 min-w-0">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant leading-tight">
              {t('dashboard.crypto.pqLabel')}
            </span>
            <span
              data-testid="crypto-pq-value"
              className="inline-block max-w-full break-words leading-snug font-mono text-[10px] sm:text-[11px] text-brand-primary bg-brand-primary/10 px-2 py-0.5 rounded-md border border-brand-primary/25 font-bold"
              title={t('dashboard.crypto.pqValue')}
            >
              {t('dashboard.crypto.pqValue')}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant/10 text-xs">
          <span className="font-semibold text-on-surface">{t('dashboard.crypto.securityStatus')}</span>
          <span className="font-mono text-[11px] text-brand-tertiary font-bold bg-brand-tertiary/10 px-2.5 py-1 rounded-md border border-brand-tertiary/25 tracking-wide">
            {t('dashboard.crypto.securityStatusValue')}
          </span>
        </div>
        {degradationAlert}
      </div>
    </div>
  );
}
