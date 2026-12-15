/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Unlock, 
  ShieldAlert, 
  Fingerprint, 
  Eye, 
  EyeOff, 
  RotateCcw, 
  Smartphone, 
  HelpCircle,
  ArrowUpSquare,
  ShieldCheck,
  Cpu,
  GlobeLock,
  Check
} from 'lucide-react';
import {
  forgetRememberedAccountSecretKey,
  getRememberedAccountSecretKey,
  isAccountSecretKeyRequired,
  isMasterPasswordSet,
  isRememberSecretKeySupported,
  rememberAccountSecretKey,
  resetSystem,
  setupMasterPasswordWithSecretKey,
  verifyMasterPassword,
  isVaultStorageUnreadableError,
} from '../lib/storage';
import {
  authenticateBiometricCredentials,
  isBiometricEnabled,
  isBiometricSupported,
  isBiometricV2UpgradeRequired,
  getBiometricType,
  subscribeBiometric,
  type BiometricState,
} from '../lib/biometric';
import { APP_NAME } from '../lib/branding';
import { useLanguage } from '../i18n/LanguageContext';
import {
  generateAccountSecretKey,
  isAccountSecretKeyFormatValid,
} from '../lib/secretKey';
import { subscribeDesktopSecureStorage } from '../lib/secureStorage';
import KalderaShieldLogo from '../../assets/KalderaShield-app-icon.png';
import { saveEmergencyKit } from '../lib/emergencyKit';
import { validateMasterPassword } from '../lib/security';
import { LockScreenHeader } from './lock/LockScreenHeader';
import { LockScreenSecretKeySection } from './lock/LockScreenSecretKeySection';
import { LockScreenBiometricSection } from './lock/LockScreenBiometricSection';
import { LockScreenResetModal } from './lock/LockScreenResetModal';
import { LockScreenRecoveryModal } from './lock/LockScreenRecoveryModal';
import { LockScreenVaultRecovery } from './lock/LockScreenVaultRecovery';
import type { LegalTermsTab } from './lock/LegalTermsModal';
import { LegalTermsModal } from './lock/LegalTermsModal';
import { PasswordStrengthMeter } from './common/PasswordStrengthMeter';

import {
  recordFailedUnlockAttempt,
  resetFailedUnlockAttempts as clearLockoutState,
  getUnlockAttemptLockoutDelayMs as getLockoutRemainingMs,
} from '../lib/vaultSession';

function getBiometricUnlockErrorMessage(err: unknown, t: ReturnType<typeof useLanguage>['t']): string {
  const errorObj = err && typeof err === 'object' ? (err as { name?: string; code?: string; message?: string }) : null;
  if (errorObj?.name === "SecurityError" || errorObj?.name === "NotAllowedError") {
    return t('lock.error.biometricPermission');
  }

  switch (errorObj?.code) {
    case 'biometric.unsupported':
      return t('lock.error.biometricUnsupported');
    case 'biometric.integrityMismatch':
      return t('lock.error.biometricIntegrity');
    case 'biometric.missingBundle':
    case 'biometric.authenticationCancelled':
      return t('lock.error.biometricFailed');
    default:
      return errorObj?.message || (err instanceof Error ? err.message : t('lock.error.biometricFailed'));
  }
}

interface LockScreenProps {
  onUnlock?: () => void;
  isAutofillPending?: boolean;
  integrityWarning?: boolean;
}

export default function LockScreen({ onUnlock = () => {}, isAutofillPending = false, integrityWarning = false }: LockScreenProps) {
  const { t } = useLanguage();
  const isSetup = isMasterPasswordSet();
  const requiresSecretKey = isAccountSecretKeyRequired();
  const rememberedSecretKey = getRememberedAccountSecretKey();
  // The only platform that can store the key is the one that injects the secure
  // storage bridge (Android Keystore or Desktop OS Keychain via Tauri).
  // Track this reactively because desktop secure storage initializes
  // asynchronously after the initial cold-start render.
  const [canRememberSecretKey, setCanRememberSecretKey] = useState(() => isRememberSecretKeySupported());
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  /**
   * Whether this setup is offering a second factor at all.
   *
   * The Secret Key used to be generated unconditionally on first setup and then
   * silently discarded by `setupMasterPasswordWithSecretKey` on any platform
   * that cannot store one: the user was shown a 45-character key, told it was
   * mandatory, offered an emergency kit containing it, and then got a vault
   * sealed with the master password alone. The kit they saved would never have
   * recovered anything.
   *
   * So a key is only generated where it can be kept. Where it cannot, setup
   * offers one factor and says so, rather than promising two and delivering one.
   */
  const offersSecretKeyAtSetup = canRememberSecretKey;
  const [secretKey, setSecretKey] = useState(() => (
    rememberedSecretKey || (isSetup || !offersSecretKeyAtSetup ? '' : generateAccountSecretKey())
  ));
  const [rememberSecretKey, setRememberSecretKey] = useState(!isSetup ? true : Boolean(rememberedSecretKey));
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockoutRemainingMs, setLockoutRemainingMs] = useState(() => getLockoutRemainingMs());
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  // Subscribe to desktop secure storage completion (hydrates availability & rememberedSecretKey if delayed)
  useEffect(() => {
    const syncSecureStorage = () => {
      const supported = isRememberSecretKeySupported();
      setCanRememberSecretKey(supported);
      if (isSetup) {
        const remembered = getRememberedAccountSecretKey();
        if (remembered) {
          setSecretKey(remembered);
          setRememberSecretKey(true);
        }
      } else if (supported) {
        setSecretKey((prev) => (prev && isAccountSecretKeyFormatValid(prev) ? prev : generateAccountSecretKey()));
        setRememberSecretKey(true);
      }
    };
    return subscribeDesktopSecureStorage(syncSecureStorage);
  }, [isSetup]);

  // Defensive fallback: if first-time setup offers a secret key, ensure it is generated and never empty
  useEffect(() => {
    if (!isSetup && offersSecretKeyAtSetup && (!secretKey || !isAccountSecretKeyFormatValid(secretKey))) {
      setSecretKey(generateAccountSecretKey());
    }
  }, [isSetup, offersSecretKeyAtSetup, secretKey]);

  // Micro-interaction UI states
  const [isShaking, setIsShaking] = useState(false);
  const [isCapsLockOn, setIsCapsLockOn] = useState(false);

  // Biometric Unlock States
  const [biometricError, setBiometricError] = useState<string | null>(() => {
    if (isBiometricV2UpgradeRequired()) {
      return t('lock.error.biometricV2Upgrade');
    }
    return null;
  });
  const [biometricLoading, setBiometricLoading] = useState(false);
  const isBiometricPendingRef = useRef(false);
  const hasAutoTriggeredRef = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  /**
   * K-4: set when the vault file itself is present but unreadable. The vault is
   * NOT openable in that state, so the ordinary unlock affordances are the wrong
   * answer — the user needs a restore path, not another password attempt.
   */
  const [showVaultRecovery, setShowVaultRecovery] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showLegalModal, setShowLegalModal] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalTermsTab>('terms');

  /**
   * Biometric availability is module state that arrives asynchronously: the
   * bundle is read from IndexedDB or the OS credential store during storage
   * initialisation, which this screen deliberately renders *before* — App shows
   * the lock screen immediately for a 0.3s cold start.
   *
   * Reading it during render therefore captured whatever happened to be true at
   * mount, which on a cold start is "not configured", and nothing re-rendered
   * afterwards. A user with biometric unlock enabled was shown a password-only
   * lock screen for the whole session, with no error and no way to tell that the
   * feature was still on. Subscribing is what makes the late answer land; the
   * remembered-secret-key state immediately above uses the same pattern for the
   * same reason.
   */
  const [biometricState, setBiometricState] = useState<BiometricState>(() => ({
    enabled: isBiometricEnabled(),
    type: getBiometricType(),
    upgradeRequired: isBiometricV2UpgradeRequired(),
  }));

  useEffect(() => subscribeBiometric(setBiometricState), []);

  const isBioEnabled = biometricState.enabled;
  const lockoutRemainingSeconds = Math.ceil(lockoutRemainingMs / 1000);
  const isLockedOut = lockoutRemainingMs > 0;

  const triggerShake = () => {
    setIsShaking(true);
    if (shakeTimerRef.current !== null) {
      clearTimeout(shakeTimerRef.current);
    }
    shakeTimerRef.current = setTimeout(() => {
      shakeTimerRef.current = null;
      setIsShaking(false);
    }, 500);
  };

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) {
        clearTimeout(shakeTimerRef.current);
        shakeTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isLockedOut) return;

    const interval = window.setInterval(() => {
      setLockoutRemainingMs(getLockoutRemainingMs());
    }, 250);

    return () => window.clearInterval(interval);
  }, [isLockedOut]);

  useEffect(() => {
    if (isSetup) {
      const remembered = getRememberedAccountSecretKey();
      if (remembered) {
        setSecretKey((prev) => prev || remembered);
        setRememberSecretKey(true);
      }
    }
  }, [isSetup]);

  const getRateLimitMessage = (remainingSeconds: number) =>
    `${t('lock.error.rateLimitedPrefix')} ${remainingSeconds} ${t('lock.error.rateLimitedSuffix')}`;

  /**
   * K-4: the vault file exists but could not be decoded. This is a storage
   * failure, not a wrong password, so it must not shake the form, must not
   * consume a brute-force attempt, and must not invite the user to "try again"
   * — the fix is to restore a snapshot.
   */
  const isUnreadableVault = (err: unknown): boolean => isVaultStorageUnreadableError(err);

  /** K-4: open the restore panel instead of leaving the user on a dead form. */
  const openVaultRecovery = useCallback(() => {
    setError(t('lock.error.vaultUnreadable'));
    setShowVaultRecovery(true);
  }, [t]);

  const handleBiometricUnlock = useCallback(async () => {
    if (isBiometricPendingRef.current) return;

    // Y-1: the biometric path previously bypassed brute-force lockout —
    // authenticators rate-limit nothing, so the password path's gates apply
    // here too, before any key material is unwrapped.
    const lockoutMs = getLockoutRemainingMs();
    if (lockoutMs > 0) {
      setLockoutRemainingMs(lockoutMs);
      setBiometricError(getRateLimitMessage(Math.ceil(lockoutMs / 1000)));
      return;
    }

    isBiometricPendingRef.current = true;

    setBiometricError(null);
    setError(null);
    setBiometricLoading(true);

    try {
      if (!isBiometricSupported()) {
        throw new Error(t('lock.error.biometricUnsupported'));
      }
      const { masterPassword: decryptedMaster, secretKey: bioSecretKey } = await authenticateBiometricCredentials();
      const currentRemembered = getRememberedAccountSecretKey();
      const effectiveSecretKey = bioSecretKey || currentRemembered;
      if (await verifyMasterPassword(decryptedMaster, effectiveSecretKey)) {
        clearLockoutState();
        setLockoutRemainingMs(0);
        onUnlock();
      } else {
        triggerShake();
        // Y-1: a failed biometric verification feeds the same brute-force
        // lockout as a failed password attempt.
        const lockout = recordFailedUnlockAttempt();
        setLockoutRemainingMs(Math.max(0, lockout.lockedUntil - Date.now()));
        throw new Error(t('lock.error.biometricIntegrity'));
      }
    } catch (err: unknown) {
      if (isUnreadableVault(err)) {
        // K-4: not a credential problem, so no shake and no lockout counter.
        openVaultRecovery();
        return;
      }
      setBiometricError(getBiometricUnlockErrorMessage(err, t));
    } finally {
      setBiometricLoading(false);
      isBiometricPendingRef.current = false;
    }
  }, [onUnlock, t]);

  // Auto trigger biometric prompt on lock screen if enabled. Y-1: never
  // auto-prompt while a brute-force lockout is active.
  useEffect(() => {
    if (isSetup && isBioEnabled && !isLockedOut && !hasAutoTriggeredRef.current) {
      hasAutoTriggeredRef.current = true;
      const timer = setTimeout(() => {
        handleBiometricUnlock();
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [handleBiometricUnlock, isBioEnabled, isSetup, isLockedOut]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setError(null);
    setBiometricError(null);

    try {
      if (!isSetup) {
        if (!validateMasterPassword(password)) {
          triggerShake();
          setError(t('lock.error.complexity'));
          return;
        }
        if (password !== confirmPassword) {
          triggerShake();
          setError(t('lock.error.confirmationMismatch'));
          return;
        }
        if (offersSecretKeyAtSetup && !isAccountSecretKeyFormatValid(secretKey)) {
          triggerShake();
          setError(t('lock.error.secretKeyInvalid'));
          return;
        }
        if (!termsAccepted) {
          triggerShake();
          setError(t('lock.terms.errorRequired'));
          return;
        }
        await setupMasterPasswordWithSecretKey(password, secretKey, rememberSecretKey);
        clearLockoutState();
        onUnlock();
      } else {
        const remainingMs = getLockoutRemainingMs();
        if (remainingMs > 0) {
          triggerShake();
          setLockoutRemainingMs(remainingMs);
          setError(getRateLimitMessage(Math.ceil(remainingMs / 1000)));
          return;
        }

        const currentRemembered = getRememberedAccountSecretKey();
        const currentRequires = isAccountSecretKeyRequired();
        const submittedSecretKey = currentRequires ? (currentRemembered || secretKey) : null;
        if (currentRequires && !currentRemembered && (!submittedSecretKey || !isAccountSecretKeyFormatValid(submittedSecretKey))) {
          triggerShake();
          setError(t('lock.error.secretKeyRequired'));
          return;
        }
        if (await verifyMasterPassword(password, submittedSecretKey)) {
          if (rememberSecretKey && submittedSecretKey) {
            rememberAccountSecretKey(submittedSecretKey);
          } else if (!rememberSecretKey && currentRemembered) {
            forgetRememberedAccountSecretKey();
          }
          clearLockoutState();
          setLockoutRemainingMs(0);
          onUnlock();
        } else {
          triggerShake();
          const lockout = recordFailedUnlockAttempt();
          const remainingSeconds = Math.ceil((lockout.lockedUntil - Date.now()) / 1000);
          setLockoutRemainingMs(Math.max(0, lockout.lockedUntil - Date.now()));
          setError(`${t('lock.error.invalidPassword')} ${getRateLimitMessage(remainingSeconds)}`);
        }
      }
    } catch (err) {
      if (isUnreadableVault(err)) {
        // K-4: a damaged vault file is not a wrong password. Shaking the form
        // and appending a technical message would push the user to retype a
        // correct password forever; the actionable answer is snapshot restore.
        console.error('[KalderaShield] Vault file unreadable:', err);
        openVaultRecovery();
        return;
      }
      triggerShake();
      console.error('[KalderaShield] Unlock/setup error:', err);
      const message = err instanceof Error ? err.message : String(err);
      setError(`${t('lock.error.cryptoFailed', 'Vault initialization failed.')} (${message})`);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleDownloadEmergencyKit = async () => {
    try {
      let keyToSave = secretKey;
      if (!isSetup && (!keyToSave || !isAccountSecretKeyFormatValid(keyToSave))) {
        keyToSave = generateAccountSecretKey();
        setSecretKey(keyToSave);
      }
      const saved = await saveEmergencyKit(keyToSave);
      if (!saved) {
        setError(t('lock.error.emergencyKitCancelled'));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(`${t('lock.error.emergencyKitSaveFailed')} (${message})`);
    }
  };

  const handleConfirmReset = async () => {
    setResetLoading(true);
    try {
      await resetSystem();
      clearLockoutState();
      window.location.reload();
    } catch (err) {
      console.error('[KalderaShield] Reset error:', err);
      const message = err instanceof Error ? err.message : String(err);
      setError(`${t('lock.error.resetFailed')} (${message})`);
      setShowResetConfirm(false);
    } finally {
      setResetLoading(false);
    }
  };

  const passwordValid = !isSetup && password.length > 0 && validateMasterPassword(password);
  const confirmStepDone = passwordValid && confirmPassword.length > 0 && password === confirmPassword;
  const secretKeyStepDone =
    confirmStepDone && (!offersSecretKeyAtSetup || isAccountSecretKeyFormatValid(secretKey));
  const readyStepDone = secretKeyStepDone && termsAccepted;

  const onboardingSteps = [
    {
      num: '01',
      label: t('lock.field.newMasterPassword'),
      done: passwordValid,
      active: !passwordValid,
    },
    {
      num: '02',
      label: offersSecretKeyAtSetup ? t('lock.secret.title') : t('lock.field.confirmPassword'),
      done: secretKeyStepDone,
      active: passwordValid && !secretKeyStepDone,
    },
    {
      num: '03',
      label: t('lock.action.setup'),
      done: readyStepDone,
      active: secretKeyStepDone && !readyStepDone,
    },
  ];

  return (
    <div
      data-testid="lock-screen-scroll-container"
      className="lock-screen-scroll bg-brand-bg text-on-surface selection:bg-brand-primary/30 selection:text-white relative touch-pan-y"
    >
      {/* Background atmospheric volcanic/emerald aura & precision geometric lattice */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[780px] h-[520px] bg-brand-primary/10 rounded-full blur-[150px]" />
        <div className="absolute bottom-0 right-1/4 w-[420px] h-[360px] bg-brand-tertiary/8 rounded-full blur-[140px]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:48px_48px] opacity-40" />
      </div>

      <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-10 sm:py-5 min-h-full flex flex-col">
        {/* Top bar: Brand mark on left, Quick Theme + Offline + Language on right */}
        <LockScreenHeader />

        {/* Center Hero Glass Console (Concept B Caldera Forge / Concept A Obsidian Emerald) */}
        <div className="w-full my-auto py-4 sm:py-6 flex items-center justify-center">
          <div className="relative w-full max-w-[960px] mx-auto">
            {/* Ambient Glow Halo behind Console */}
            <div className="absolute -inset-2 bg-gradient-to-br from-brand-primary/18 via-brand-secondary/8 to-brand-tertiary/14 rounded-[28px] blur-2xl opacity-55 -z-10 pointer-events-none" />

            <div
              className={`w-full surface-panel surface-panel-highlight rounded-3xl overflow-hidden relative z-10 transition-all duration-300 ${
                isShaking ? 'animate-shake border-red-500/50 ring-2 ring-red-500/20' : ''
              }`}
            >
              {/* Top Horizontal 3-Step Onboarding Progress Rail */}
              {!isSetup && (
                <div
                  data-testid="lock-onboarding-stepper"
                  className="px-5 sm:px-10 py-4 border-b border-outline-variant/15 bg-surface-lowest/45"
                >
                  <div className="flex items-center justify-between gap-2 sm:gap-4 max-w-2xl mx-auto">
                    {onboardingSteps.map((step, idx) => (
                      <React.Fragment key={step.num}>
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-mono font-bold border transition-all shrink-0 ${
                              step.done
                                ? 'bg-brand-tertiary/20 border-brand-tertiary text-brand-tertiary'
                                : step.active
                                  ? 'bg-brand-primary/20 border-brand-primary text-brand-primary shadow-sm shadow-brand-primary/40 ring-4 ring-brand-primary/15'
                                  : 'bg-surface-high/60 border-outline-variant/30 text-on-surface-variant'
                            }`}
                          >
                            {step.done ? <Check className="w-3.5 h-3.5" /> : step.num}
                          </span>
                          <span
                            className={`text-[11px] sm:text-xs font-semibold truncate ${
                              step.done
                                ? 'text-brand-tertiary'
                                : step.active
                                  ? 'text-on-surface'
                                  : 'text-on-surface-variant/70'
                            }`}
                          >
                            {step.label}
                          </span>
                        </div>
                        {idx < onboardingSteps.length - 1 && (
                          <div className="flex-1 h-px bg-outline-variant/25 min-w-[16px]" />
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              )}

              {/* Split 2-Column Console Interior */}
              <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                {/* Left Brand & Emblem Sanctuary (5 columns on desktop) */}
                <div className="hidden lg:flex lg:col-span-5 flex-col items-center justify-center text-center p-8 xl:p-10 lg:border-r border-outline-variant/15 relative overflow-hidden bg-surface-lowest/35">
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="w-64 h-64 rounded-full bg-brand-primary/14 blur-[80px]" />
                  </div>

                  {/* Subtle geometric shield lattice backdrop */}
                  <svg
                    className="pointer-events-none absolute w-72 h-72 text-brand-tertiary/10"
                    viewBox="0 0 200 200"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M100 12 L172 42 V102 C172 146 141 177 100 190 C59 177 28 146 28 102 V42 L100 12 Z"
                      stroke="currentColor"
                      strokeWidth="1.2"
                    />
                    <path
                      d="M100 30 L156 54 V101 C156 135 132 160 100 171 C68 160 44 135 44 101 V54 L100 30 Z"
                      stroke="currentColor"
                      strokeWidth="0.9"
                    />
                    <line x1="100" y1="12" x2="100" y2="190" stroke="currentColor" strokeWidth="0.7" />
                    <line x1="28" y1="100" x2="172" y2="100" stroke="currentColor" strokeWidth="0.7" />
                  </svg>

                  <div className="relative z-10 flex flex-col items-center space-y-5">
                    <div className="relative group">
                      <div className="absolute -inset-3 rounded-3xl bg-brand-primary/20 blur-2xl opacity-70 group-hover:opacity-95 transition-opacity pointer-events-none" />
                      <img
                        src={KalderaShieldLogo}
                        alt="KalderaShield Logo"
                        className="relative w-28 h-28 object-contain drop-shadow-2xl group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>

                    <div className="space-y-2 max-w-xs">
                      <h1 className="font-display text-2xl xl:text-[26px] font-extrabold text-on-surface leading-tight tracking-tight">
                        {isSetup ? t('lock.panel.unlockTitle') : t('lock.panel.setupTitle')}
                      </h1>
                      <p className="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
                        {isSetup
                          ? t('lock.panel.unlockDescription')
                          : `${APP_NAME} ${t('lock.panel.setupDescriptionSuffix')}`}
                      </p>
                    </div>

                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-container/90 border border-outline-variant/25 text-[11px] font-mono text-on-surface-variant shadow-sm">
                      <span className="text-brand-primary font-semibold">Argon2id</span>
                      <span className="opacity-40">·</span>
                      <span className="text-on-surface font-semibold">AES-256-GCM</span>
                      <span className="opacity-40">·</span>
                      <span className="text-brand-tertiary font-semibold">FIPS 203/204</span>
                    </div>
                  </div>
                </div>

                {/* Right Form Sanctuary (7 columns on desktop, full width on mobile) */}
                <div className="lg:col-span-7 p-5 sm:p-8 lg:p-9 flex flex-col justify-center">
                  {/* Mobile-only compact header */}
                  <div className="flex flex-col items-center text-center mb-5 lg:hidden">
                    <div className="w-14 h-14 rounded-2xl bg-brand-primary/10 border border-brand-primary/25 flex items-center justify-center mb-3 shadow-md shadow-brand-primary/15 overflow-hidden">
                      <img src={KalderaShieldLogo} alt="KalderaShield Logo" className="w-11 h-11 object-contain" />
                    </div>
                    <h1 className="font-display text-2xl font-extrabold text-on-surface leading-tight tracking-tight">
                      {isSetup ? t('lock.panel.unlockTitle') : t('lock.panel.setupTitle')}
                    </h1>
                    <p className="text-xs text-on-surface-variant mt-1.5 leading-relaxed max-w-xs">
                      {isSetup
                        ? t('lock.panel.unlockDescription')
                        : `${APP_NAME} ${t('lock.panel.setupDescriptionSuffix')}`}
                    </p>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-4">
                  {integrityWarning && (
                  <div
                    data-testid="asset-integrity-warning"
                    className="flex items-start gap-3 p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs leading-relaxed animate-fade-in text-left"
                  >
                    <ShieldAlert className="w-5 h-5 shrink-0 text-amber-400 mt-0.5" />
                    <div>
                      <span className="block font-bold text-on-surface">
                        {t('security.assetIntegrityTitle')}
                      </span>
                      <span className="block mt-1 text-on-surface-variant/80">
                        {t('security.assetIntegrityMessage')}
                      </span>
                    </div>
                  </div>
                )}

                {isAutofillPending && isSetup && (
                    <div
                      data-testid="lock-autofill-pending-banner"
                      className="flex items-start gap-3 p-4 rounded-xl bg-brand-primary/10 border border-brand-primary/20 text-brand-primary text-xs leading-relaxed animate-fade-in"
                    >
                      <Smartphone className="w-5 h-5 shrink-0 text-brand-primary mt-0.5" />
                      <div className="text-left">
                        <span className="block font-bold text-on-surface">{t('lock.autofill.title')}</span>
                        <span className="block mt-1 text-on-surface-variant">{t('lock.autofill.description')}</span>
                      </div>
                    </div>
                  )}

                  {error && (
                    <div role="alert" className="flex items-start gap-3 p-4 rounded-xl bg-brand-error/10 border border-brand-error/20 text-brand-error text-xs leading-relaxed animate-fade-in text-left">
                      <ShieldAlert className="w-5 h-5 shrink-0 text-red-400 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  {biometricError && (
                    <div role="alert" className="flex items-start gap-3 p-4 rounded-xl bg-brand-error/10 border border-brand-error/20 text-red-400 text-xs leading-relaxed animate-fade-in text-left">
                      <Fingerprint className="w-5 h-5 shrink-0 text-red-400 mt-0.5" />
                      <span>{biometricError}</span>
                    </div>
                  )}

                  {/* Primary Password Input Container */}
                  <div className="text-left">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mb-2">
                      <label htmlFor="lock-master-password" className="block text-[10px] font-bold tracking-wider text-on-surface-variant uppercase">
                        {isSetup ? t('lock.field.masterPassword') : t('lock.field.newMasterPassword')}
                      </label>
                      <span className="text-[10px] text-zinc-500 font-medium">{t('lock.field.minimumLength')}</span>
                    </div>
                    <div className="relative">
                      <input
                        id="lock-master-password"
                        data-testid="lock-password-input"
                        type={showPassword ? 'text' : 'password'}
                        aria-invalid={Boolean(error)}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onKeyDown={(e) => {
                          if (typeof e.getModifierState === 'function') {
                            setIsCapsLockOn(Boolean(e.getModifierState('CapsLock')));
                          }
                        }}
                        onKeyUp={(e) => {
                          if (typeof e.getModifierState === 'function') {
                            setIsCapsLockOn(Boolean(e.getModifierState('CapsLock')));
                          }
                        }}
                        onBlur={() => setIsCapsLockOn(false)}
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        data-lpignore="true"
                        data-1p-ignore="true"
                        data-bwignore="true"
                        data-kalderashield-ignore="true"
                        data-form-type="other"
                        className="w-full bg-surface-lowest hover:bg-surface-lowest/80 focus:bg-surface-lowest border border-outline-variant/25 focus:border-brand-primary/50 rounded-xl pl-4 pr-11 py-3 sm:py-3.5 text-on-surface placeholder-on-surface-variant/45 focus:ring-2 focus:ring-brand-primary/20 focus:outline-none transition-all duration-300 text-center tracking-widest text-lg font-mono"
                        placeholder="••••••••"
                        required
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-on-surface-variant/60 hover:text-on-surface rounded-md focus:outline-none cursor-pointer"
                        title={showPassword ? t('lock.action.hide') : t('lock.action.show')}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {/* Caps Lock Detector Warning */}
                    {isCapsLockOn && (
                      <div
                        data-testid="caps-lock-warning"
                        role="status"
                        className="flex items-center gap-1.5 text-[10px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/25 px-2.5 py-1 rounded-lg mt-2 animate-fade-in"
                      >
                        <ArrowUpSquare className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('lock.capsLockOn', 'BÜYÜK HARF AÇIK (Caps Lock)')}</span>
                      </div>
                    )}

                    {/* Setup Mode: Real-time Password Strength Meter */}
                    {!isSetup && password && (
                      <PasswordStrengthMeter password={password} />
                    )}
                  </div>

                  {/* Setup Mode: Password Confirmation */}
                  {!isSetup && (
                    <div className="text-left">
                      <label htmlFor="lock-confirm-password" className="block text-[10px] font-bold tracking-wider text-on-surface-variant uppercase mb-2">
                        {t('lock.field.confirmPassword')}
                      </label>
                      <div className="relative">
                        <input
                          id="lock-confirm-password"
                          data-testid="lock-confirm-password-input"
                          type={showConfirmPassword ? 'text' : 'password'}
                          aria-invalid={Boolean(error)}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          onKeyDown={(e) => setIsCapsLockOn(e.getModifierState('CapsLock'))}
                          onKeyUp={(e) => setIsCapsLockOn(e.getModifierState('CapsLock'))}
                          onBlur={() => setIsCapsLockOn(false)}
                          autoComplete="off"
                          autoCorrect="off"
                          autoCapitalize="off"
                          spellCheck={false}
                          data-lpignore="true"
                          data-1p-ignore="true"
                          data-bwignore="true"
                          data-kalderashield-ignore="true"
                          data-form-type="other"
                          className="w-full bg-surface-lowest hover:bg-surface-lowest/80 focus:bg-surface-lowest border border-outline-variant/25 focus:border-brand-primary/50 rounded-xl pl-4 pr-11 py-3 sm:py-3.5 text-on-surface placeholder-on-surface-variant/45 focus:ring-2 focus:ring-brand-primary/20 focus:outline-none transition-all duration-300 text-center tracking-widest text-lg font-mono"
                          placeholder="••••••••"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-on-surface-variant/60 hover:text-on-surface rounded-md focus:outline-none cursor-pointer"
                          title={showConfirmPassword ? t('lock.action.hide') : t('lock.action.show')}
                        >
                          {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Secret Key Section */}
                  <LockScreenSecretKeySection
                    secretKey={secretKey}
                    setSecretKey={setSecretKey}
                    isSetup={isSetup}
                    requiresSecretKey={requiresSecretKey}
                    canRememberSecretKey={canRememberSecretKey}
                    rememberSecretKey={rememberSecretKey}
                    setRememberSecretKey={setRememberSecretKey}
                    onDownloadEmergencyKit={handleDownloadEmergencyKit}
                  />

                  {/* Terms of Service & Privacy Policy Consent for First-Time Setup */}
                  {!isSetup && (
                    <div className="pt-1 pb-0.5 text-left">
                      <label className="flex items-start gap-2.5 cursor-pointer text-xs text-on-surface-variant/90 select-none group">
                        <input
                          data-testid="lock-terms-checkbox"
                          type="checkbox"
                          checked={termsAccepted}
                          onChange={(e) => setTermsAccepted(e.target.checked)}
                          className="mt-0.5 w-4 h-4 rounded border-outline-variant/30 text-brand-primary focus:ring-brand-primary/20 accent-brand-primary cursor-pointer shrink-0"
                        />
                        <span className="leading-relaxed text-xs">
                          {t('lock.terms.agreePrefix') ? `${t('lock.terms.agreePrefix')} ` : ''}
                          <button
                            data-testid="lock-terms-link"
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setLegalModalTab('terms');
                              setShowLegalModal(true);
                            }}
                            className="text-brand-primary underline hover:text-brand-primary/80 font-bold cursor-pointer inline p-0 bg-transparent border-none"
                          >
                            {t('lock.terms.termsLink')}
                          </button>
                          {` ${t('lock.terms.and')} `}
                          <button
                            data-testid="lock-privacy-link"
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setLegalModalTab('privacy');
                              setShowLegalModal(true);
                            }}
                            className="text-brand-primary underline hover:text-brand-primary/80 font-bold cursor-pointer inline p-0 bg-transparent border-none"
                          >
                            {t('lock.terms.privacyLink')}
                          </button>
                          {t('lock.terms.agreeSuffix').trim() ? t('lock.terms.agreeSuffix') : ''}
                        </span>
                      </label>
                    </div>
                  )}

                  {/* CTA Action button */}
                  <button
                    data-testid="lock-submit-button"
                    type="submit"
                    disabled={isSubmitting || (isSetup && isLockedOut)}
                    aria-busy={isSubmitting}
                    className="w-full flex items-center justify-center gap-2.5 bg-brand-primary text-brand-on-primary py-3.5 sm:py-4 rounded-xl font-bold transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer shadow-lg shadow-brand-primary/10 hover:brightness-110 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:scale-100"
                  >
                    {isSubmitting ? (
                      <>
                        <span className="w-4 h-4 rounded-full border-2 border-brand-on-primary/30 border-t-brand-on-primary animate-spin" />
                        <span>{isSetup ? t('lock.action.unlock') : t('lock.action.setup')}</span>
                      </>
                    ) : isSetup ? (
                      <>
                        <Unlock className="w-4.5 h-4.5" />
                        <span>{isLockedOut ? `${lockoutRemainingSeconds}s` : t('lock.action.unlock')}</span>
                      </>
                    ) : (
                      <>
                        <Fingerprint className="w-4.5 h-4.5" />
                        <span>{t('lock.action.setup')}</span>
                      </>
                    )}
                  </button>

                  {/* Biometric Trigger Button */}
                  <LockScreenBiometricSection
                    isSetup={isSetup}
                    isBioEnabled={isBioEnabled}
                    biometricLoading={biometricLoading}
                    biometricType={biometricState.type}
                    onBiometricUnlock={handleBiometricUnlock}
                  />
                </form>

                {/* Recovery Options & Reset Vault - only shown when vault is already set up */}
                {isSetup && (
                  <div className="mt-5 pt-5 border-t border-outline-variant/10 space-y-2">
                    <button
                      data-testid="lock-forgot-password-button"
                      type="button"
                      onClick={() => setShowRecoveryModal(true)}
                      className="w-full flex items-center justify-center gap-2 text-xs font-bold text-brand-primary hover:text-brand-primary/80 py-2.5 rounded-xl transition-all cursor-pointer bg-brand-primary/5 border border-brand-primary/10 hover:bg-brand-primary/10"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>{t('lock.forgotPassword')}</span>
                    </button>

                    <button
                      data-testid="lock-reset-vault-button"
                      type="button"
                      onClick={() => setShowResetConfirm(true)}
                      className="w-full flex items-center justify-center gap-2 text-[11px] font-medium text-on-surface-variant/50 hover:text-red-400 py-2 rounded-xl transition-all cursor-pointer hover:bg-red-500/5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t('lock.action.resetVault')}</span>
                    </button>
                  </div>
                )}

                  {/* Zero-Knowledge Security Trust Badges */}
                  <div className="mt-4 pt-4 border-t border-outline-variant/10 flex flex-wrap items-center justify-center sm:justify-between gap-x-3 gap-y-2 text-[9px] sm:text-[10px] font-mono text-on-surface-variant/65 select-none">
                    <div className="flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-brand-primary" />
                      <span>{t('lock.badge.aes', 'AES-256-GCM')}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Cpu className="w-3 h-3 text-brand-secondary" />
                      <span>{t('lock.badge.argon2', 'Argon2id KDF')}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <GlobeLock className="w-3 h-3 text-brand-tertiary" />
                      <span>{t('lock.badge.offline', '%100 Çevrimdışı')}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Reset Confirmation Modal */}
        <LockScreenResetModal
          isOpen={showResetConfirm}
          onClose={() => setShowResetConfirm(false)}
          onConfirmReset={handleConfirmReset}
          resetLoading={resetLoading}
        />

        {/* K-4: restore-from-snapshot for an unreadable vault file */}
        {showVaultRecovery && (
          <LockScreenVaultRecovery
            masterPassword={password}
            secretKey={getRememberedAccountSecretKey() || (isAccountSecretKeyRequired() ? secretKey : null)}
            onRestored={async () => {
              setShowVaultRecovery(false);
              const effectiveKey = getRememberedAccountSecretKey() || (isAccountSecretKeyRequired() ? secretKey : null);
              if (password) {
                await verifyMasterPassword(password, effectiveKey).catch(() => {});
              }
              onUnlock();
            }}
            onDismiss={() => setShowVaultRecovery(false)}
            onResetVault={() => {
              setShowVaultRecovery(false);
              setShowResetConfirm(true);
            }}
          />
        )}

        {/* Password Recovery Center Modal */}
        <LockScreenRecoveryModal
          isOpen={showRecoveryModal}
          onClose={() => setShowRecoveryModal(false)}
          onUnlockedAfterRecovery={onUnlock}
          onClearLockoutState={clearLockoutState}
        />

        {/* Legal Terms & Privacy Policy Modal. Keyed so the tab always matches the
            link that was followed. */}
        <LegalTermsModal
          key={showLegalModal ? legalModalTab : 'closed'}
          isOpen={showLegalModal}
          onClose={() => setShowLegalModal(false)}
          initialTab={legalModalTab}
        />
      </div>

      {/* Futuristic clean footer */}
      <footer className="hidden w-full border-t border-outline-variant/5 py-4 bg-surface-lowest/40 text-center text-[10px] text-on-surface-variant/30 font-mono flex-col sm:flex-row items-center justify-between px-6 gap-2">
        <span>© 2026 {t('lock.footer.name')}</span>
        <span>{t('lock.footer.crypto')}</span>
      </footer>
    </div>
  );
}
