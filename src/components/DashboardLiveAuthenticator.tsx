import { Check, Copy, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { useLanguage } from '../i18n/LanguageContext';
import { getLogoForPlatform } from '../lib/display';
import { getAvatarToneClass } from '../lib/formatters';
import { generateTOTP } from '../lib/otp';
import type { VaultItem } from '../types';

interface DashboardLiveAuthenticatorProps {
  items: VaultItem[];
  totpCountdown: number;
  copiedField: string | null;
  onSelect: (item: VaultItem) => void;
  onCopyText: (text: string, field: string) => void;
  maxItems?: number;
}

const TOTP_PERIOD_SECONDS = 30;
const RING_CIRCUMFERENCE = 2 * Math.PI * 15;

export default function DashboardLiveAuthenticator({
  items,
  totpCountdown,
  copiedField,
  onSelect,
  onCopyText,
  maxItems = 3,
}: DashboardLiveAuthenticatorProps) {
  const { t } = useLanguage();

  const totpItems = useMemo(() => {
    return items
      .filter((item) => !item.deleted && Boolean(item.totpSecret && item.totpSecret.trim()))
      .slice(0, maxItems);
  }, [items, maxItems]);

  const [codesById, setCodesById] = useState<Record<string, string>>({});
  const isCycleReset = totpCountdown === TOTP_PERIOD_SECONDS;

  useEffect(() => {
    if (totpItems.length === 0) return;

    let cancelled = false;
    void (async () => {
      const entries = await Promise.all(
        totpItems.map(async (item) => {
          const code = await generateTOTP(item.totpSecret || '');
          return [item.id, code] as const;
        }),
      );
      if (!cancelled) {
        setCodesById(Object.fromEntries(entries));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [totpItems, isCycleReset]);

  if (totpItems.length === 0) return null;

  const clampedSeconds = Math.max(0, Math.min(TOTP_PERIOD_SECONDS, totpCountdown));
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - clampedSeconds / TOTP_PERIOD_SECONDS);
  const isExpiringSoon = clampedSeconds <= 6;

  return (
    <section
      data-testid="dashboard-live-authenticator"
      className="surface-panel surface-panel-highlight rounded-2xl p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex items-center justify-between gap-2 border-b border-outline-variant/15 pb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-brand-tertiary animate-pulse shrink-0" />
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-on-surface flex items-center gap-1.5 truncate">
            <ShieldCheck className="w-4 h-4 text-brand-primary shrink-0" />
            <span className="truncate">{t('vault.smart.has2fa')} · TOTP</span>
          </h3>
        </div>
        <span className="text-[11px] font-mono text-on-surface-variant shrink-0 tabular-nums">
          {clampedSeconds}s
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {totpItems.map((item) => {
          const code = codesById[item.id] ?? '••• •••';
          const rawDigits = code.replace(/\s+/g, '');
          const copyField = `dashboard-totp-${item.id}`;
          const isCopied = copiedField === copyField;
          const logoUrl = getLogoForPlatform(item.title, item.url);
          const avatarTone = getAvatarToneClass(item.title || item.id);

          return (
            <div
              key={item.id}
              data-testid={`dashboard-totp-card-${item.id}`}
              className="surface-card surface-card-hover rounded-xl p-3.5 flex flex-col justify-between gap-3 min-w-0"
            >
              <div className="flex items-center justify-between gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => onSelect(item)}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40 rounded-lg"
                >
                  <div
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 overflow-hidden ${
                      logoUrl ? 'bg-surface-lowest border-outline-variant/20' : avatarTone
                    }`}
                  >
                    {logoUrl ? (
                      <img alt={item.title} className="w-5 h-5 object-contain" src={logoUrl} referrerPolicy="no-referrer" />
                    ) : (
                      <span className="font-display font-bold text-xs">
                        {(item.title || '?').charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-on-surface group-hover:text-brand-primary transition-colors truncate" title={item.title}>
                      {item.title}
                    </p>
                    {item.username && (
                      <p className="text-[10px] text-on-surface-variant font-mono truncate" title={item.username}>
                        {item.username}
                      </p>
                    )}
                  </div>
                </button>

                <div className="relative w-9 h-9 shrink-0 flex items-center justify-center" aria-hidden="true">
                  <svg className="w-9 h-9 -rotate-90" viewBox="0 0 36 36">
                    <circle
                      cx="18"
                      cy="18"
                      r="15"
                      fill="none"
                      strokeWidth="2.5"
                      className="text-surface-high stroke-current"
                    />
                    <circle
                      cx="18"
                      cy="18"
                      r="15"
                      fill="none"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeDasharray={RING_CIRCUMFERENCE}
                      strokeDashoffset={strokeDashoffset}
                      className={`stroke-current transition-all duration-300 ${
                        isExpiringSoon ? 'text-brand-primary' : 'text-brand-tertiary'
                      }`}
                    />
                  </svg>
                  <span className="absolute text-[9px] font-mono font-bold text-on-surface-variant tabular-nums">
                    {clampedSeconds}s
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant/10">
                <span
                  data-testid={`dashboard-totp-code-${item.id}`}
                  className="font-mono text-lg font-extrabold tracking-widest text-on-surface tabular-nums"
                >
                  {code}
                </span>
                <button
                  type="button"
                  data-testid={`dashboard-totp-copy-${item.id}`}
                  onClick={() => onCopyText(rawDigits, copyField)}
                  className="p-2 rounded-lg bg-surface-high/80 hover:bg-brand-primary/15 border border-outline-variant/20 hover:border-brand-primary/35 text-on-surface-variant hover:text-brand-primary transition-all cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40"
                  title={t('loginDetail.copyTotp', 'Copy 2FA Code')}
                  aria-label={t('loginDetail.copyTotp', 'Copy 2FA Code')}
                >
                  {isCopied ? (
                    <Check className="w-4 h-4 text-brand-tertiary" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
