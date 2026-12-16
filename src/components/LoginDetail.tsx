import { useEffect, useState } from 'react';
import { Check, Copy, Eye, EyeOff, ShieldAlert } from 'lucide-react';

import { useLanguage } from '../i18n/LanguageContext';
import { generateTOTP, getTotpPeriod, TOTPValidationError } from '../lib/otp';
import { supportsTwoFactor } from '../lib/security';
import type { VaultItem } from '../types';
import { TotpCountdownRing } from './totp/TotpCountdownRing';

import { useSensitiveRevealContext } from '../context/SensitiveRevealContext';
import { ColoredPassword } from './common/ColoredPassword';

interface LoginDetailProps {
  item: VaultItem;
  copiedField: string | null;
  isPasswordRevealed?: boolean;
  totpCountdown: number;
  onTogglePasswordReveal?: () => void;
  onCopyText: (text: string, field: string) => void;
  onEdit?: () => void;
}

export default function LoginDetail({
  item,
  copiedField,
  isPasswordRevealed: propIsPasswordRevealed,
  totpCountdown,
  onTogglePasswordReveal: propOnTogglePasswordReveal,
  onCopyText,
  onEdit,
}: LoginDetailProps) {
  const { t } = useLanguage();
  const revealCtx = useSensitiveRevealContext();
  const isPasswordRevealed = propIsPasswordRevealed ?? revealCtx.revealed.password;
  const onTogglePasswordReveal = propOnTogglePasswordReveal ?? (() => revealCtx.toggleReveal('password'));
  const [totpCode, setTotpCode] = useState<string>('');
  const [nextTotpCode, setNextTotpCode] = useState<string>('');
  const [hasTotpValidationError, setHasTotpValidationError] = useState<boolean>(false);
  const totpPeriod = getTotpPeriod(item.totpSecret);

  useEffect(() => {
    let active = true;
    if (item.category === 'login' && item.totpSecret) {
      const nowMs = Date.now();
      Promise.all([
        generateTOTP(item.totpSecret, { timestampMs: nowMs }),
        generateTOTP(item.totpSecret, { timestampMs: nowMs + totpPeriod * 1000 }),
      ])
        .then(([code, nextCode]) => {
          if (active) {
            setTotpCode(code);
            setNextTotpCode(nextCode);
            setHasTotpValidationError(false);
          }
        })
        .catch((error) => {
          if (active) {
            const isValidationError = error instanceof TOTPValidationError || (error instanceof Error && error.name === 'TOTPValidationError');
            setHasTotpValidationError(Boolean(isValidationError));
            if (isValidationError) {
              setTotpCode('000 000');
              setNextTotpCode('');
            }
          }
        });
    } else {
      setTotpCode('');
      setNextTotpCode('');
      setHasTotpValidationError(false);
    }
    return () => {
      active = false;
    };
  }, [item.category, item.totpSecret, totpCountdown, totpPeriod]);

  if (item.category !== 'login') return null;

  return (
    <div className="space-y-3.5">
      <div className="surface-panel surface-panel-highlight p-4 sm:p-5 rounded-2xl space-y-2">
        <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
          {t('loginDetail.username')}
        </label>
        <div className="flex items-center justify-between gap-2 bg-surface-lowest/90 border border-outline-variant/15 rounded-xl px-3.5 py-2.5">
          <span data-testid="login-username-value" className="font-mono font-semibold text-sm sm:text-base text-on-surface break-all">{item.username}</span>
          <button
            data-testid="login-username-copy-button"
            onClick={() => onCopyText(item.username, 'username')}
            className={`p-2 rounded-lg cursor-pointer shrink-0 transition-all duration-300 border focus:outline-none ${
              copiedField === 'username'
                ? 'border-brand-tertiary/40 bg-brand-tertiary/15 text-brand-tertiary scale-105'
                : 'border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/35 hover:bg-brand-primary/10'
            }`}
            title={t('loginDetail.copy')}
          >
            {copiedField === 'username' ? (
              <Check className="w-4 h-4 text-brand-tertiary animate-in zoom-in-50 duration-200" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      <div className="surface-panel surface-panel-highlight p-4 sm:p-5 rounded-2xl space-y-2">
        <label className="block text-[10px] font-bold tracking-widest text-on-surface-variant uppercase">
          {t('loginDetail.password')}
        </label>
        <div className="flex items-center justify-between gap-2 bg-surface-lowest/90 border border-outline-variant/15 rounded-xl px-3.5 py-2.5">
          <span data-testid="login-password-value" className="font-mono text-sm sm:text-base tracking-wider break-all text-on-surface select-all">
            {isPasswordRevealed
              ? item.password
                ? <ColoredPassword password={item.password} />
                : t('loginDetail.emptyPassword')
              : '••••••••••••••••'}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              data-testid="login-password-reveal-button"
              onClick={onTogglePasswordReveal}
              className="p-2 rounded-lg border border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/35 hover:bg-brand-primary/10 transition-all focus:outline-none cursor-pointer"
              title={isPasswordRevealed ? t('loginDetail.hide') : t('loginDetail.show')}
            >
              {isPasswordRevealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
            <button
              data-testid="login-password-copy-button"
              onClick={() => onCopyText(item.password || '', 'password')}
              className={`p-2 rounded-lg cursor-pointer transition-all duration-300 border focus:outline-none ${
                copiedField === 'password'
                  ? 'border-brand-tertiary/40 bg-brand-tertiary/15 text-brand-tertiary scale-105'
                  : 'border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/35 hover:bg-brand-primary/10'
              }`}
              title={t('loginDetail.copy')}
            >
              {copiedField === 'password' ? (
                <Check className="w-4 h-4 text-brand-tertiary animate-in zoom-in-50 duration-200" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="surface-panel surface-panel-highlight p-4 sm:p-5 rounded-2xl space-y-2.5">
        <label className="text-[10px] font-bold tracking-widest text-on-surface-variant uppercase flex items-center justify-between gap-2">
          <span>{t('loginDetail.totp')}</span>
          {item.totpSecret && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-tertiary/10 border border-brand-tertiary/20 text-brand-tertiary font-mono lowercase text-[10px] whitespace-nowrap shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-tertiary animate-pulse" />
              {t('loginDetail.mfaActive')}
            </span>
          )}
        </label>
        <div className="flex items-center justify-between gap-3 bg-surface-lowest/90 border border-outline-variant/15 rounded-xl px-4 py-3">
          {item.totpSecret ? (
            hasTotpValidationError ? (
              <div className="text-xs text-brand-secondary py-1 text-left leading-relaxed">
                {t('loginDetail.invalidTotp')}
              </div>
            ) : (
              <>
                <div className="flex flex-col">
                  <span className="font-mono text-xl sm:text-3xl font-extrabold text-brand-primary tracking-[0.12em] sm:tracking-[0.2em] whitespace-nowrap tabular-nums">
                    {totpCode}
                  </span>
                  {totpCountdown <= 5 && nextTotpCode && (
                    <span
                      data-testid="login-totp-next-preview"
                      className="text-[11px] font-mono text-on-surface-variant mt-0.5 tabular-nums"
                    >
                      → {nextTotpCode}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <TotpCountdownRing secondsLeft={totpCountdown} totalDuration={totpPeriod} />
                  <button
                    type="button"
                    data-testid="login-totp-copy-button"
                    onClick={() => onCopyText(totpCode.replace(' ', ''), 'totp')}
                    className={`p-2 rounded-lg cursor-pointer transition-all duration-300 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40 ${
                      copiedField === 'totp'
                        ? 'border-brand-tertiary/40 bg-brand-tertiary/15 text-brand-tertiary scale-105'
                        : 'border-outline-variant/20 bg-surface-high/70 text-on-surface-variant hover:text-brand-primary hover:border-brand-primary/35 hover:bg-brand-primary/10'
                    }`}
                    title={t('loginDetail.copyTotp')}
                  >
                    {copiedField === 'totp' ? (
                      <Check className="w-4 h-4 text-brand-tertiary animate-in zoom-in-50 duration-200" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </>
            )
          ) : supportsTwoFactor(item.url) ? (
            <div
              data-testid="login-missing-2fa-alert"
              className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-left"
            >
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  {t('loginDetail.twoFactorMissing')}
                </span>
                <p className="text-[11px] text-amber-200/80 leading-normal">
                  {t('loginDetail.twoFactorMissingDesc')}
                </p>
              </div>
              {onEdit && (
                <button
                  type="button"
                  data-testid="login-add-totp-button"
                  onClick={onEdit}
                  className="px-2.5 py-1 text-xs font-semibold rounded-md bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 transition-all shrink-0 self-start sm:self-auto cursor-pointer"
                >
                  {t('loginDetail.addTotpAction')}
                </button>
              )}
            </div>
          ) : (
            <div className="text-xs text-on-surface-variant/40 italic py-1 text-left">
              {t('loginDetail.noTotp')}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
