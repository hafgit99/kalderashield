/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { Cloud, Database, Fingerprint, KeyRound, Lock, Settings, Sliders, Wrench } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { isAndroidAutofillSupported } from '../lib/androidAutofill';
import { subscribeDesktopSecureStorage } from '../lib/secureStorage';
import { isAccountSecretKeyRequired, isRememberSecretKeySupported } from '../lib/storage';
import { useSettingsVaultItems } from '../hooks/useSettingsVaultItems';
import { useSettingsPassword } from '../hooks/useSettingsPassword';
import { useSettingsBiometric } from '../hooks/useSettingsBiometric';
import { useSettingsEmergencyKit } from '../hooks/useSettingsEmergencyKit';
import { useSettingsStorageMigration } from '../hooks/useSettingsStorageMigration';
import { useSettingsExtensionToken } from '../hooks/useSettingsExtensionToken';
import { useSettingsPasskey } from '../hooks/useSettingsPasskey';
import { useSettingsBackupImport } from '../hooks/useSettingsBackupImport';
import { SettingsLanguageCard } from './settings/SettingsLanguageCard';
import { SettingsThemeCard } from './settings/SettingsThemeCard';
import { SettingsPasswordCard } from './settings/SettingsPasswordCard';
import { SettingsStatsCard } from './settings/SettingsStatsCard';
import { SettingsLegalCard } from './settings/SettingsLegalCard';
import { LegalTermsModal } from './lock/LegalTermsModal';
import type { LegalTermsTab } from './lock/LegalTermsModal';
import { BlockedRequestsPanel } from './settings/BlockedRequestsPanel';
import { SettingsBiometricCard } from './settings/SettingsBiometricCard';
import { SettingsAutofillCard } from './settings/SettingsAutofillCard';
import { SettingsSyncSection } from './settings/SettingsSyncSection';
import { SettingsBackupSection } from './settings/SettingsBackupSection';
import { SettingsRecoverySection } from './settings/SettingsRecoverySection';
import { SettingsDangerZone } from './settings/SettingsDangerZone';
import { SettingsEmergencyKitCard } from './settings/SettingsEmergencyKitCard';
import { SettingsAutoLockCard } from './settings/SettingsAutoLockCard';
import { SettingsPostQuantumCard } from './settings/SettingsPostQuantumCard';
import { SettingsStorageMigrationCard } from './settings/SettingsStorageMigrationCard';
import { SettingsExtensionTokenCard } from './settings/SettingsExtensionTokenCard';
import { SettingsUpdateCard } from './settings/SettingsUpdateCard';
import PasswordConfirmModal from './PasswordConfirmModal';
import { PasskeyManager } from './PasskeyManager';
import type { AppNotification } from '../types';

interface SettingsPanelProps {
  onDatabaseChanged: () => void | Promise<void>;
  autoLockDuration: number;
  onAutoLockDurationChange: (duration: number) => void;
  onNotify?: (notification: AppNotification) => void;
}

export default function SettingsPanel({
  onDatabaseChanged,
  autoLockDuration,
  onAutoLockDurationChange,
  onNotify,
}: SettingsPanelProps) {
  const { language, setLanguage, t } = useLanguage();

  // Which document the legal modal opens on. Null means closed; the card passes
  // the tab it was clicked from, so Settings -> Terms lands on the terms rather
  // than on whichever one was read last.
  const [legalTab, setLegalTab] = useState<LegalTermsTab | null>(null);
  const [activeSection, setActiveSection] = useState<'all' | 'general' | 'security' | 'recovery' | 'passkey' | 'backup' | 'sync' | 'advanced'>('general');
  const showSection = (section: 'general' | 'security' | 'recovery' | 'passkey' | 'backup' | 'sync' | 'advanced') =>
    activeSection === 'all' || activeSection === section;

  /* Whether the emergency kit has anything to recover on this platform.
   * Subscribe to desktop secure storage so the card appears as soon as the
   * OS credential store finishes hydrating on cold start. */
  const requiresSecretKey = isAccountSecretKeyRequired();
  const [canRememberSecretKey, setCanRememberSecretKey] = useState(() => isRememberSecretKeySupported());

  useEffect(() => {
    return subscribeDesktopSecureStorage(() => {
      setCanRememberSecretKey(isRememberSecretKeySupported());
    });
  }, []);

  const {
    items,
    setItems,
    triggerReseed,
    triggerResetAll,
  } = useSettingsVaultItems({ onDatabaseChanged, onNotify });

  const {
    oldPassword,
    newPassword,
    confirmPassword,
    passwordError,
    passwordSuccess,
    onOldPasswordChange,
    onNewPasswordChange,
    onConfirmPasswordChange,
    handlePasswordChange,
  } = useSettingsPassword({ onDatabaseChanged });

  const {
    biometricEnabled,
    biometricError,
    biometricSuccess,
    biometricLoading,
    isPasswordPromptOpen,
    passwordPromptError,
    isConfirmingBiometricPassword,
    autofillEnabled,
    autofillMessage,
    autofillError,
    handleToggleBiometric,
    handleConfirmBiometricPassword,
    handleOpenAndroidAutofillSettings,
    closePasswordPrompt,
  } = useSettingsBiometric();

  const {
    emergencySecretKey,
    onEmergencySecretKeyChange,
    emergencyKitSuccess,
    emergencyKitError,
    handleDownloadEmergencyKit,
    handleDownloadEmergencyKitPdf,
  } = useSettingsEmergencyKit();

  const {
    storageMigrationStatus,
    storageMigrationMessage,
    handleWaSqliteMigration,
  } = useSettingsStorageMigration({ onDatabaseChanged, onNotify });

  const {
    tokenRotateStatus,
    tokenRotateMessage,
    handleRotateToken,
  } = useSettingsExtensionToken();

  const {
    passkeyStatusKey,
    passkeyStatusKind,
    passkeyBusy,
    handleCreatePasskey,
    handleAuthenticatePasskey,
    handleDeletePasskey,
    passkeyRecords,
  } = useSettingsPasskey({
    items,
    setItems,
    onDatabaseChanged,
  });

  const {
    useMasterForBackup,
    setUseMasterForBackup,
    customBackupPassword,
    setCustomBackupPassword,
    backupSuccess,
    backupError,
    isExporting,
    onExportEncrypted,
    onExportPlain,
    plainExportArmed,
    plainExportConfirmation,
    setPlainExportConfirmation,
    holdProgress,
    startHoldExport,
    cancelHoldExport,
    importState,
    decryptPasswordInput,
    setDecryptPasswordInput,
    handleDecryptAndImport,
    resetImportFlowState,
    onDragOver,
    onDragLeave,
    onDrop,
    triggerImportSelect,
    isDragOver,
    fileInputRef,
    handleFileSelect,
  } = useSettingsBackupImport({
    setItems,
    onDatabaseChanged,
  });

  // Auto-Lock Option Selectors
  const lockOptions = [
    { value: 15, label: t('settings.autoLock.15s') },
    { value: 30, label: t('settings.autoLock.30s') },
    { value: 60, label: t('settings.autoLock.1m') },
    { value: 300, label: t('settings.autoLock.5m') },
    { value: 900, label: t('settings.autoLock.15m') },
    { value: 1800, label: t('settings.autoLock.30m') },
    { value: 3600, label: t('settings.autoLock.1h') },
    { value: 7200, label: t('settings.autoLock.2h') }
  ];

  return (
    <div className="space-y-4 sm:space-y-5 max-w-6xl mx-auto pb-6 sm:pb-10" id="settings-panel-container">
      {/* Title block */}
      <div className="surface-panel surface-panel-highlight rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3" id="settings-title-section">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-brand-primary/15 flex items-center justify-center border border-brand-primary/25 shrink-0">
            <Settings className="w-5 h-5 text-brand-primary" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold font-display text-on-surface tracking-tight">{t('settings.title')}</h2>
            <p className="hidden sm:block text-xs text-on-surface-variant mt-0.5">{t('settings.subtitle')}</p>
          </div>
        </div>
        <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tertiary/10 border border-brand-tertiary/20 text-[11px] font-mono font-semibold text-brand-tertiary shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-brand-tertiary" />
          <span>SQLite OPFS · Zero-Cloud</span>
        </span>
      </div>

      {/* 2-Column Modern Settings Studio: Sticky Left Category Rail + Focused Right Content Pane */}
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        <nav
          role="tablist"
          aria-label={t('settings.title')}
          data-testid="settings-section-tabs"
          className="w-full lg:w-[254px] shrink-0 lg:sticky lg:top-4 surface-panel rounded-2xl p-2 flex flex-row lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible scrollbar-hide"
        >
          {([
            { id: 'general', icon: Sliders, label: t('settings.theme.title') },
            { id: 'security', icon: Lock, label: t('nav.audit') },
            { id: 'recovery', icon: KeyRound, label: t('settings.nav.recovery') },
            { id: 'passkey', icon: Fingerprint, label: t('passkey.tab.title') },
            { id: 'backup', icon: Database, label: t('settings.nav.backup') },
            { id: 'sync', icon: Cloud, label: t('settings.sync.title') },
            { id: 'advanced', icon: Wrench, label: t('nav.systemHealth') },
          ] as const).map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-testid={`settings-tab-${tab.id}`}
                onClick={() => setActiveSection(tab.id)}
                className={`relative shrink-0 lg:w-full inline-flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border whitespace-nowrap ${
                  isSelected
                    ? 'bg-brand-primary/15 text-brand-primary border-brand-primary/30 lg:before:absolute lg:before:left-0 lg:before:top-2 lg:before:bottom-2 lg:before:w-1 lg:before:rounded-r-full lg:before:bg-brand-primary'
                    : 'text-on-surface-variant border-transparent hover:text-on-surface hover:bg-surface-high/60'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}

          <div className="hidden lg:block my-1.5 border-t border-outline-variant/15" />

          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'all'}
            data-testid="settings-tab-all"
            onClick={() => setActiveSection('all')}
            className={`relative shrink-0 lg:w-full inline-flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer border whitespace-nowrap ${
              activeSection === 'all'
                ? 'bg-brand-primary/15 text-brand-primary border-brand-primary/30'
                : 'text-on-surface-variant/80 border-transparent hover:text-on-surface hover:bg-surface-high/60'
            }`}
          >
            <Settings className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t('detail.category.all', 'All')}</span>
          </button>
        </nav>

        <div className="flex-1 min-w-0 w-full space-y-4 sm:space-y-5">
          {showSection('general') && (
            <div className="space-y-4 sm:space-y-5 animate-fade-in">
              <SettingsThemeCard />

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-5 items-stretch">
                <SettingsLanguageCard
                  language={language}
                  onLanguageChange={setLanguage}
                />

                <SettingsAutoLockCard
                  autoLockDuration={autoLockDuration}
                  lockOptions={lockOptions}
                  onAutoLockDurationChange={onAutoLockDurationChange}
                />
              </div>

              {/* The legal documents are permanent, not a first-run obstacle, so they are
                  readable from inside the app without locking the vault first. */}
              <SettingsLegalCard onOpenLegal={(tab) => setLegalTab(tab)} />
            </div>
          )}

          {showSection('security') && (
            <div className="space-y-4 sm:space-y-5 animate-fade-in">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5" id="settings-top-row">
                <SettingsStatsCard
                  itemCount={items.length}
                  onReseedDemo={triggerReseed}
                />

                <SettingsPasswordCard
                  oldPassword={oldPassword}
                  newPassword={newPassword}
                  confirmPassword={confirmPassword}
                  passwordError={passwordError}
                  passwordSuccess={passwordSuccess}
                  onOldPasswordChange={onOldPasswordChange}
                  onNewPasswordChange={onNewPasswordChange}
                  onConfirmPasswordChange={onConfirmPasswordChange}
                  onSubmit={handlePasswordChange}
                />
              </div>

              {/* Post-Quantum Cryptography (PQC) Protection Summary */}
              <SettingsPostQuantumCard />
            </div>
          )}

          {showSection('recovery') && (
            <div className="space-y-4 sm:space-y-5 animate-fade-in">
              {(requiresSecretKey || canRememberSecretKey) && (
                <SettingsEmergencyKitCard
                  emergencySecretKey={emergencySecretKey}
                  onEmergencySecretKeyChange={onEmergencySecretKeyChange}
                  emergencyKitSuccess={emergencyKitSuccess}
                  emergencyKitError={emergencyKitError}
                  onDownloadEmergencyKit={handleDownloadEmergencyKit}
                  onDownloadEmergencyKitPdf={handleDownloadEmergencyKitPdf}
                />
              )}

              {/* Recovery Options (Recovery Key & Password Hint) */}
              <SettingsRecoverySection />
            </div>
          )}

          {showSection('passkey') && (
            <div className="space-y-4 sm:space-y-5 animate-fade-in">
              {/* Biometric Lock Settings Card */}
              <SettingsBiometricCard
                biometricEnabled={biometricEnabled}
                biometricLoading={biometricLoading}
                biometricSuccess={biometricSuccess}
                biometricError={biometricError}
                onToggleBiometric={handleToggleBiometric}
              />

              {/* Android Autofill Settings Card */}
              {isAndroidAutofillSupported() && (
                <SettingsAutofillCard
                  autofillEnabled={autofillEnabled}
                  autofillMessage={autofillMessage}
                  autofillError={autofillError}
                  onOpenAutofillSettings={handleOpenAndroidAutofillSettings}
                />
              )}

              {/* Passkey (WebAuthn) management */}
              <PasskeyManager
                records={passkeyRecords}
                statusKey={passkeyStatusKey}
                statusKind={passkeyStatusKind}
                busy={passkeyBusy}
                onCreatePasskey={handleCreatePasskey}
                onAuthenticatePasskey={handleAuthenticatePasskey}
                onDeletePasskey={handleDeletePasskey}
              />
            </div>
          )}

          {showSection('backup') && (
            <div className="space-y-4 sm:space-y-5 animate-fade-in">
              {/* Backup, Encryption, and Import Rows */}
              <SettingsBackupSection
                onDatabaseChanged={onDatabaseChanged}
                onNotify={(msg, kind) =>
                  onNotify?.({
                    title: 'KalderaShield',
                    message: msg,
                    type: kind === 'error' ? 'danger' : (kind || 'info'),
                  })
                }
                useMasterForBackup={useMasterForBackup}
                setUseMasterForBackup={setUseMasterForBackup}
                customBackupPassword={customBackupPassword}
                setCustomBackupPassword={setCustomBackupPassword}
                backupSuccess={backupSuccess}
                backupError={backupError}
                isExporting={isExporting}
                onExportEncrypted={onExportEncrypted}
                onExportPlain={onExportPlain}
                plainExportArmed={plainExportArmed}
                plainExportConfirmation={plainExportConfirmation}
                setPlainExportConfirmation={setPlainExportConfirmation}
                holdProgress={holdProgress}
                startHoldExport={startHoldExport}
                cancelHoldExport={cancelHoldExport}
                importState={importState}
                decryptPasswordInput={decryptPasswordInput}
                setDecryptPasswordInput={setDecryptPasswordInput}
                handleDecryptAndImport={handleDecryptAndImport}
                resetImportFlowState={resetImportFlowState}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                triggerImportSelect={triggerImportSelect}
                isDragOver={isDragOver}
                fileInputRef={fileInputRef}
                handleFileSelect={handleFileSelect}
              />
            </div>
          )}

          {showSection('sync') && (
            <div className="space-y-4 sm:space-y-5 animate-fade-in">
              {/* Cloud Sync (E2EE) Section */}
              <SettingsSyncSection />
            </div>
          )}

          {showSection('advanced') && (
            <div className="space-y-4 sm:space-y-5 animate-fade-in">
              {/* Blocked Network Requests (Air-Gap policy log) */}
              <BlockedRequestsPanel />

              {/* Storage Backend Migration Section */}
              <SettingsStorageMigrationCard
                storageMigrationStatus={storageMigrationStatus}
                storageMigrationMessage={storageMigrationMessage}
                onMigrate={handleWaSqliteMigration}
              />

              {/* Extension Token Rotation — desktop only */}
              <SettingsExtensionTokenCard
                tokenRotateStatus={tokenRotateStatus}
                tokenRotateMessage={tokenRotateMessage}
                onRotateToken={handleRotateToken}
              />

              {/* Desktop App Auto-Updates */}
              <SettingsUpdateCard />

              {/* Extreme Danger Zone */}
              <SettingsDangerZone
                onResetAll={triggerResetAll}
              />
            </div>
          )}
        </div>
      </div>

      {/* Biometric Master Password Confirmation Modal */}
      <PasswordConfirmModal
        isOpen={isPasswordPromptOpen}
        isLoading={isConfirmingBiometricPassword}
        errorMessage={passwordPromptError}
        onConfirm={handleConfirmBiometricPassword}
        onCancel={closePasswordPrompt}
      />

      {/* Privacy Policy and Terms of Use, opened from the card above. The key
          makes each open a fresh instance, so the tab matches the button that
          was clicked rather than whatever was read last. */}
      <LegalTermsModal
        key={legalTab ?? 'closed'}
        isOpen={legalTab !== null}
        initialTab={legalTab ?? 'terms'}
        onClose={() => setLegalTab(null)}
      />
    </div>
  );
}