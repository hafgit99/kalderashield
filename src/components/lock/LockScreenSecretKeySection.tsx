/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AlertTriangle, FileDown, KeyRound } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

interface LockScreenSecretKeySectionProps {
  secretKey: string;
  setSecretKey: (val: string) => void;
  isSetup: boolean;
  requiresSecretKey: boolean;
  /**
   * Whether this platform can actually store the key. `rememberAccountSecretKey`
   * writes through `window.KalderaShieldAndroidSecureStorage`, which only the
   * Android WebView injects; everywhere else it fails closed and returns false.
   */
  canRememberSecretKey: boolean;
  rememberSecretKey: boolean;
  setRememberSecretKey: (val: boolean) => void;
  onDownloadEmergencyKit: () => void | Promise<void>;
  onDownloadEmergencyKitPdf?: () => void | Promise<void>;
}

export function LockScreenSecretKeySection({
  secretKey,
  setSecretKey,
  isSetup,
  requiresSecretKey,
  canRememberSecretKey,
  rememberSecretKey,
  setRememberSecretKey,
  onDownloadEmergencyKit,
  onDownloadEmergencyKitPdf,
}: LockScreenSecretKeySectionProps) {
  const { t } = useLanguage();

  if (isSetup && !requiresSecretKey) {
    return null;
  }

  /**
   * First-time setup on a platform that cannot keep the key: render nothing.
   *
   * The section used to render here anyway -- field, "cannot be remembered"
   * warning and the emergency kit button. Every part of that is a promise the
   * platform cannot keep: the field was mandatory, and the kit exported a key
   * that `setupMasterPasswordWithSecretKey` then discarded, so the vault it
   * described did not exist.
   *
   * A vault that genuinely requires a key keeps the section even where the
   * platform cannot store one -- that key was sealed in somewhere else, and the
   * emergency kit is the only way to get it back.
   */
  if (!isSetup && !requiresSecretKey && !canRememberSecretKey) {
    return null;
  }

  return (
    <div
      data-testid="lock-secret-key-card"
      className="rounded-xl bg-surface-lowest/90 border border-outline-variant/25 p-2.5 sm:p-3.5 space-y-2 sm:space-y-2.5 text-left"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-brand-primary/15 border border-brand-primary/25 flex items-center justify-center text-brand-primary shrink-0">
            <KeyRound className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-on-surface truncate">
            {t('lock.secret.title')}
          </span>
        </div>
        <span className="text-[10px] font-mono font-bold text-brand-tertiary bg-brand-tertiary/10 border border-brand-tertiary/20 px-2 py-0.5 rounded-md shrink-0">
          A4 · 256-bit
        </span>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <label className="flex-1 min-w-0">
          <span className="sr-only">{t('lock.secret.label')}</span>
          <input
            data-testid="lock-secret-key-input"
            type="text"
            value={secretKey}
            onChange={(e) => setSecretKey(e.target.value)}
            readOnly={!isSetup}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            data-lpignore="true"
            data-1p-ignore="true"
            data-bwignore="true"
            data-kalderashield-ignore="true"
            data-form-type="other"
            className="w-full bg-surface-low/90 border border-outline-variant/25 rounded-lg px-3 py-2 text-on-surface focus:ring-2 focus:ring-brand-primary/25 focus:border-brand-primary/50 focus:outline-none transition-all tracking-wider text-[11px] font-mono truncate"
            placeholder="A4-XXXX-XXXX-XXXX-XXXX"
            required={requiresSecretKey}
          />
        </label>

        {!isSetup && (
          <button
            data-testid="lock-emergency-kit-button"
            type="button"
            onClick={onDownloadEmergencyKitPdf ?? onDownloadEmergencyKit}
            className="inline-flex items-center justify-center gap-1.5 text-[11px] font-bold border border-outline-variant/30 bg-surface-high/90 hover:bg-brand-primary/15 hover:border-brand-primary/35 hover:text-brand-primary text-on-surface px-3 py-2 rounded-lg transition-all cursor-pointer shrink-0 whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5 text-brand-primary shrink-0" />
            <span>{t('lock.secret.downloadEmergencyKit')}</span>
          </button>
        )}
      </div>

      {canRememberSecretKey ? (
        <label className="flex items-center gap-2 text-left text-[11px] text-on-surface-variant cursor-pointer pt-0.5">
          <input
            data-testid="lock-remember-secret-key-checkbox"
            type="checkbox"
            checked={rememberSecretKey}
            onChange={(e) => setRememberSecretKey(e.target.checked)}
            className="accent-brand-primary cursor-pointer shrink-0"
          />
          <span className="truncate">{t('lock.secret.rememberThisDevice')}</span>
        </label>
      ) : (
        <div
          data-testid="lock-secret-key-no-secure-store"
          className="p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-lg flex items-start gap-2 text-left"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
          <p className="text-[10px] text-amber-400/90 leading-relaxed">
            {t('lock.secret.noSecureStore')}
          </p>
        </div>
      )}
    </div>
  );
}
