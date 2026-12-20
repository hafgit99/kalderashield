/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import MobileSidebarBackdrop from './components/MobileSidebarBackdrop';
import SidebarNavigation from './components/SidebarNavigation';
import TopBar from './components/TopBar';
import MainContent from './components/MainContent';
import FloatingVaultAction from './components/FloatingVaultAction';
import CommandPalette from './components/CommandPalette';
import { PrivacyShieldBackdrop } from './components/PrivacyShieldBackdrop';
import { CopiedToastNotification } from './components/CopiedToastNotification';
import AppModals from './components/AppModals';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SensitiveRevealProvider } from './context/SensitiveRevealContext';
import { useClipboardFeedback } from './hooks/useClipboardFeedback';
import { useSensitiveReveal } from './hooks/useSensitiveReveal';
import { useVaultQueries } from './hooks/useVaultQueries';
import { useVaultSelection } from './hooks/useVaultSelection';
import { useProfileSettings } from './hooks/useProfileSettings';
import { useConfirmModal } from './hooks/useConfirmModal';
import { useTotpCountdown } from './hooks/useTotpCountdown';
import { getTotpPeriod } from './lib/otp';
import { useVaultData } from './hooks/useVaultData';
import { useAttachmentDownload } from './hooks/useAttachmentDownload';
import { useTrashActions } from './hooks/useTrashActions';
import { useAppNavigation } from './hooks/useAppNavigation';
import { useVaultFormState } from './hooks/useVaultFormState';
import { resolveAndroidBackAction, useVaultMobileView } from './hooks/useVaultMobileView';
import { useVaultFilters } from './hooks/useVaultFilters';
import { useUnlockedVaultRefresh } from './hooks/useUnlockedVaultRefresh';
import { useShareReceive } from './hooks/useShareReceive';
import { useSelectedItemScore } from './hooks/useSelectedItemScore';
import { useVaultStatusAction } from './hooks/useVaultStatusAction';
import { useRuntimeSecurity } from './hooks/useRuntimeSecurity';
import { useAndroidAutofillCoordinator } from './hooks/useAndroidAutofillCoordinator';
import { useAndroidRuntimeSecurity } from './hooks/useAndroidRuntimeSecurity';
import { useAssetIntegrity } from './hooks/useAssetIntegrity';
import { useAutoSnapshotScheduler } from './hooks/useAutoSnapshotScheduler';
import { useAirgapAlerts } from './hooks/useAirgapAlerts';
import { useVaultRollbackAlert } from './hooks/useVaultRollbackAlert';
import { useVaultFallbackMirrorStaleAlert } from './hooks/useVaultFallbackMirrorStaleAlert';
import { useVaultWriteConflict } from './hooks/useVaultWriteConflict';
import { VaultStaleBanner } from './components/VaultStaleBanner';
import { useLinuxSecurityStatus } from './hooks/useLinuxSecurityStatus';
import { useExtensionCredentialSync } from './hooks/useExtensionCredentialSync';
import { useExtensionCredentialListener, type ExtensionCredentialUpdatePayload } from './hooks/useExtensionCredentialListener';
import { useExtensionPasskeyListener } from './hooks/useExtensionPasskeyListener';
import { ExtensionPasskeyModal } from './components/ExtensionPasskeyModal';
import { recordPasswordHistory } from './lib/passwordHistory';
import { useKeyboardShortcuts, dispatchFocusSearchShortcut } from './hooks/useKeyboardShortcuts';
import { useVaultOrganisation } from './hooks/useVaultOrganisation';
import { useAutoUpdateCheck } from './hooks/useAutoUpdateCheck';
import { useAndroidUpdatePreference } from './hooks/useAndroidUpdatePreference';
import { isUpdateCheckDisabledAtBuildTime } from './lib/buildFlags';
import { isAndroidRuntime } from './lib/environment';
import UpdateNotificationBanner from './components/UpdateNotificationBanner';
import { useOnboardingTour } from './hooks/useOnboardingTour';
import OnboardingTour from './components/OnboardingTour';
import { useLanguage } from './i18n/LanguageContext';
import type { TranslationKey } from './i18n/translations';
import type { VaultItem } from './types';

interface UnlockedAppProps {
  unlocked: boolean;
  autoLockDuration: number;
  handleLock: () => void;
  handleAutoLockDurationChange: (duration: number) => void;
  backgroundLockDelayMs: number;
}

export default function UnlockedApp({
  unlocked,
  autoLockDuration,
  handleLock,
  handleAutoLockDurationChange,
  backgroundLockDelayMs,
}: UnlockedAppProps) {
  const { t } = useLanguage();
  const {
    copiedField,
    copyText: handleCopyText,
    clearCopiedField,
    clearCopiedIndicator,
  } = useClipboardFeedback();
  const { revealed, toggleReveal, resetReveals } = useSensitiveReveal();
  const isPasswordRevealed = revealed.password;
  const isCardNumRevealed = revealed.cardNumber;
  const isCvvRevealed = revealed.cardCvv;
  const isPinRevealed = revealed.cardPin;
  const isPasskeyExpRevealed = revealed.passkeyPrivateExponent;

  const {
    items,
    selectedItem,
    setItems,
    setSelectedItem,
    refreshDatabase,
    saveItem: handleSaveItem,
    saveItems: handleSaveItems,
    toggleFavorite: handleToggleFavorite,
    writeConflict,
    clearWriteConflict,
  } = useVaultData();

  const totpCountdown = useTotpCountdown(getTotpPeriod(selectedItem?.totpSecret));

  const {
    activeTab,
    setActiveTab,
    isSidebarOpen,
    openSidebar: handleOpenSidebar,
    closeSidebar: handleCloseSidebar,
    changeTab: handleTabChange,
    openAuditTab: handleOpenAuditTab,
    openGeneratorTab: handleOpenGeneratorTab,
  } = useAppNavigation();

  const {
    isVaultFormOpen,
    editingItem,
    openNewItemForm: handleTriggerNew,
    openEditItemForm,
    closeVaultForm: handleCloseVaultForm,
  } = useVaultFormState();

  const {
    mobileActiveView,
    setMobileActiveView,
    selectDashboard: handleSelectDashboard,
    backToList: handleBackToList,
  } = useVaultMobileView({ setSelectedItem });

  const {
    searchQuery,
    setSearchQuery,
    commitSearch,
    filterFavoritesOnly,
    setFilterFavoritesOnly,
    selectedCategory,
    setSelectedCategory,
    fuzzyEnabled,
    setFuzzyEnabled,
    selectedTags,
    toggleTag,
    clearTags,
    dateRange,
    dateField,
    setDateField,
    updateDateRange,
    clearDateRange,
    recentSearches,
    removeRecentEntry,
    clearRecent,
    resetAdvancedFilters,
  } = useVaultFilters();

  const {
    confirmConfig,
    openConfirm,
    showNotification,
    closeConfirm: handleCloseConfirm,
  } = useConfirmModal();

  const handleAutofillFocusList = useCallback(() => {
    setSelectedItem(null);
    setMobileActiveView('list');
    setFilterFavoritesOnly(false);
    setSelectedCategory('all');
  }, [setFilterFavoritesOnly, setMobileActiveView, setSelectedCategory, setSelectedItem]);

  const {
    pendingAutofillRequest,
    cancelAutofillRequest: handleCancelAutofillRequest,
    approveAutofillRequest: handleApproveAutofillRequest,
  } = useAndroidAutofillCoordinator({
    unlocked,
    setActiveTab,
    openNewItemForm: handleTriggerNew,
    showNotification,
    onAutofillFocusList: handleAutofillFocusList,
  });

  // Y-23: stable identity — the runtime-security effects bind native
  // listeners once; a fresh callback here would tear them down every render.
  // Clear only on-screen reveals and the visual "copied" badge on blur/hide so
  // switching to another app to paste does not wipe the OS clipboard before the
  // user can press Ctrl+V. The 30s auto-clear timer and vault-lock unmount path
  // still wipe the clipboard reliably via native clear_clipboard_if_unchanged_protected.
  const handleSensitiveStateClear = useCallback(() => {
    resetReveals();
    clearCopiedIndicator();
  }, [resetReveals, clearCopiedIndicator]);

  const { privacyShieldVisible, screenRecordingDetected } = useRuntimeSecurity({
    unlocked,
    onLock: handleLock,
    onSensitiveStateClear: handleSensitiveStateClear,
    backgroundLockDelayMs,
    isAutofillMode: Boolean(pendingAutofillRequest),
  });

  // K-7: gives `daily` / `weekly` snapshot frequencies a production caller.
  // Without it they were only evaluated inside useVaultLock's `lock` context,
  // so a user who kept the vault unlocked never got an automatic backup.
  useAutoSnapshotScheduler({ unlocked });

  useAirgapAlerts({
    unlocked,
    onNotify: showNotification,
  });

  useVaultRollbackAlert({
    unlocked,
    onNotify: showNotification,
  });

  // O-2: the localStorage recovery mirror can silently fall behind the
  // authoritative copy, and a user cannot see that. Announced once per
  // occurrence, right beside the rollback alert it is closest to in meaning.
  useVaultFallbackMirrorStaleAlert({
    unlocked,
    onNotify: showNotification,
  });

  // Y-15: another tab committed a newer vault, or one of our writes was refused
  // because this tab is behind. The user must be told their change did not land,
  // and the stale list must be refreshed rather than left on screen.
  const { isVaultStale, clearStale: clearVaultStale } = useVaultWriteConflict({
    unlocked,
    onNotify: showNotification,
    writeConflict,
  });

  // Re-reading the vault makes this tab current again, so the staleness banner
  // can go — but only after an actual refresh, never on the conflict flag alone.
  const refreshDatabaseAndClearStale = useCallback(async () => {
    await refreshDatabase();
    clearVaultStale();
    clearWriteConflict();
  }, [refreshDatabase, clearVaultStale, clearWriteConflict]);

  useAndroidRuntimeSecurity({
    unlocked,
    onNotify: showNotification,
  });

  useAssetIntegrity({
    unlocked,
    onNotify: showNotification,
  });

  useLinuxSecurityStatus({
    unlocked,
    onNotify: showNotification,
  });

  useExtensionCredentialSync(unlocked, items);

  const handleAddCredentialFromExtension = useCallback(
    (payload: { title: string; username: string; password: string; url: string }) => {
      handleTriggerNew({ ...payload, category: 'login' });
    },
    [handleTriggerNew],
  );

  const handleUpdateCredentialFromExtension = useCallback(
    async (payload: ExtensionCredentialUpdatePayload) => {
      const existing = items.find((item) => !item.deleted && item.id === payload.id);
      if (!existing) {
        handleTriggerNew({
          title: payload.title,
          username: payload.username,
          password: payload.password,
          url: payload.url,
          category: 'login',
        });
        return;
      }

      const now = new Date().toISOString();
      const updatedItem: VaultItem = {
        ...existing,
        password: payload.password,
        passwordHistory: recordPasswordHistory(
          existing.passwordHistory,
          existing.password,
          payload.password,
          now,
        ),
        updatedAt: now,
      };

      await handleSaveItem(updatedItem);
      const accountLabel = existing.username || payload.username;
      const itemLabel = existing.title || payload.title || '—';
      showNotification({
        title: t('vaultForm.title.edit'),
        message: accountLabel ? `${itemLabel} (${accountLabel})` : itemLabel,
        type: 'success',
      });
    },
    [items, handleSaveItem, handleTriggerNew, showNotification, t],
  );

  useExtensionCredentialListener(
    handleAddCredentialFromExtension,
    handleUpdateCredentialFromExtension,
  );

  const {
    pendingPasskeyRequest,
    matchingPasskeyRecords,
    passkeyRequestBusy,
    passkeyRequestError,
    approvePasskeyCreate,
    approvePasskeyGet,
    fallbackPasskeyToDevice,
    cancelPasskeyRequest,
  } = useExtensionPasskeyListener({
    items,
    onSaveItem: handleSaveItem,
    onNotify: showNotification,
  });

  // Share & Receive Modals state
  const {
    isShareOpen,
    sharingItem,
    isReceiveOpen,
    receivedPayload,
    openShare: handleSecureShare,
    closeShare: handleCloseShare,
    closeReceive: handleCloseReceive,
    importShare: handleImportShare,
    isSharePasswordPromptOpen: handleIsSharePasswordPromptOpen,
    shareReceiveError: handleShareReceiveError,
    submitSharePassword: handleSubmitSharePassword,
    cancelSharePasswordPrompt: handleCancelSharePasswordPrompt,
  } = useShareReceive({
    onSaveItem: handleSaveItem,
    onNotify: showNotification,
  });

  const { openVaultStatus: handleOpenVaultStatus } = useVaultStatusAction({ openConfirm });

  const {
    profileName,
    profileAvatar,
    isProfileModalOpen,
    openProfile: handleOpenProfile,
    closeProfile: handleCloseProfile,
    saveProfile: handleSaveProfile,
  } = useProfileSettings({
    onSaved: () =>
      showNotification({
        title: t('profile.savedTitle'),
        message: t('profile.savedMessage'),
        type: 'success',
      }),
  });

  const { downloadAttachment: handleDownloadAttachment } = useAttachmentDownload({
    onNotify: showNotification,
  });

  const {
    deleteItem: handleDeleteItem,
    emptyTrash: handleEmptyTrash,
    restoreTrashItem: handleRestoreTrashItem,
    deleteTrashItemPermanently: handleDeleteTrashItemPermanently,
  } = useTrashActions({
    openConfirm,
    setItems,
    setSelectedItem,
    resetReveals,
    clearCopiedField,
  });

  useUnlockedVaultRefresh({
    unlocked,
    onRefresh: refreshDatabase,
  });

  // Android update checks are opt-in (F-Droid v7.2.2 review). The F-Droid
  // build disables them entirely at build time. Desktop keeps its updater.
  const androidUpdatePreference = useAndroidUpdatePreference();
  const autoUpdate = useAutoUpdateCheck(
    unlocked &&
      !isUpdateCheckDisabledAtBuildTime &&
      (!isAndroidRuntime() || androidUpdatePreference.enabled),
  );
  const onboardingTour = useOnboardingTour(items);

  const {
    tags,
    createTag,
    updateTag,
    deleteTag,
    folders,
    smartFolders,
    smartFolderCounts,
    createSmartFolder,
    deleteSmartFolder,
    selectedFolderId,
    setSelectedFolderId,
    activeSmartFolderId,
    setActiveSmartFolderId,
    handleCreateFolder,
    handleDeleteFolder,
  } = useVaultOrganisation(items);

  const handleItemsChange = async (nextItems: VaultItem[]) => {
    await handleSaveItems(nextItems);
  };

  const {
    activeItems,
    trashItems,
    filteredItems,
    filteredItemResults,
    favoriteCount,
    loginCount,
    cardCount,
    secureNoteCount,
    passkeyCount,
    identityCount,
    auditReport,
  } = useVaultQueries({
    items,
    searchQuery,
    favoritesOnly: filterFavoritesOnly,
    selectedCategory,
    fuzzyEnabled,
    selectedTags,
    dateRange,
    dateField,
    selectedFolderId,
    activeSmartFolderId,
    folders,
    smartFolders,
  });

  const { selectItem: handleSelectItem, selectAuditItem: handleAuditSelectItem } = useVaultSelection({
    setSelectedItem,
    resetReveals,
    clearCopiedField: clearCopiedIndicator,
    setActiveTab,
    setMobileActiveView,
  });

  const handleTriggerEdit = () => {
    openEditItemForm(selectedItem);
  };

  const handleUpdateItemCategory = async (itemId: string, newCategory: VaultItem['category']) => {
    const item = items.find(i => i.id === itemId);
    if (item) {
      const updatedItem = { ...item, category: newCategory, updatedAt: new Date().toISOString() };
      await handleSaveItem(updatedItem);
      // The category union and the dictionary keys are not the same vocabulary:
      // 'secure_note' is stored, 'vaultForm.category.secureNote' is translated.
      // Building the key with a template literal compiles and renders the raw
      // key at runtime for that one case, which is the failure mode the type
      // error here is about.
      const CATEGORY_LABEL_KEYS: Record<VaultItem['category'], TranslationKey> = {
        login: 'vaultForm.category.login',
        card: 'vaultForm.category.card',
        passkey: 'vaultForm.category.passkey',
        identity: 'vaultForm.category.identity',
        secure_note: 'vaultForm.category.secureNote',
      };
      showNotification({
        title: t('vaultForm.title.edit'),
        message: t('vaultForm.categoryUpdated', {
          category: t(CATEGORY_LABEL_KEYS[newCategory]),
        }),
        type: 'success',
      });
    }
  };

  const score = useSelectedItemScore(selectedItem);

  const handleManualRefresh = async () => {
    try {
      await refreshDatabase();
      showNotification({
        title: t('top.refreshSuccessTitle'),
        message: t('top.refreshSuccessMessage'),
        type: 'success',
      });
    } catch (err) {
      console.error(err);
      showNotification({
        title: t('top.refreshErrorTitle'),
        message: t('top.refreshErrorMessage'),
        type: 'danger',
      });
    }
  };

  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  const handleToggleCommandPalette = useCallback(() => {
    setIsCommandPaletteOpen((open) => !open);
  }, []);

  const handleFocusVaultSearchFromPalette = useCallback(() => {
    setActiveTab('vault');
    setTimeout(() => {
      dispatchFocusSearchShortcut();
    }, 0);
  }, [setActiveTab]);

  useKeyboardShortcuts({
    enabled: unlocked,
    onFocusSearch: handleToggleCommandPalette,
    onNewItem: handleTriggerNew,
    onLock: handleLock,
  });

  // Android Back is handled in web code first (MainActivity asks this
  // function): close the topmost surface, return to vault tab, leave detail
  // view, or let the native side background the task.
  useEffect(() => {
    window.__KalderaShieldHandleAndroidBack = () => {
      const action = resolveAndroidBackAction({
        isVaultFormOpen,
        isProfileModalOpen,
        hasConfirmConfig: confirmConfig.isOpen,
        isSharePasswordPromptOpen: handleIsSharePasswordPromptOpen,
        isShareOpen,
        isReceiveOpen,
        isCommandPaletteOpen,
        isSidebarOpen,
        activeTab,
        mobileActiveView,
      });

      switch (action) {
        case 'close-vault-form':
          handleCloseVaultForm();
          return true;
        case 'close-profile':
          handleCloseProfile();
          return true;
        case 'close-confirm':
          handleCloseConfirm();
          return true;
        case 'cancel-share-password':
          handleCancelSharePasswordPrompt();
          return true;
        case 'close-share':
          handleCloseShare();
          return true;
        case 'close-receive':
          handleCloseReceive();
          return true;
        case 'close-command-palette':
          setIsCommandPaletteOpen(false);
          return true;
        case 'close-sidebar':
          handleCloseSidebar();
          return true;
        case 'return-to-vault-tab':
          handleTabChange('vault');
          return true;
        case 'back-to-list':
          handleBackToList();
          return true;
        case 'background-app':
          return false;
      }
    };

    return () => {
      delete window.__KalderaShieldHandleAndroidBack;
    };
  }, [
    isVaultFormOpen,
    handleCloseVaultForm,
    isProfileModalOpen,
    handleCloseProfile,
    confirmConfig.isOpen,
    handleCloseConfirm,
    handleIsSharePasswordPromptOpen,
    handleCancelSharePasswordPrompt,
    isShareOpen,
    handleCloseShare,
    isReceiveOpen,
    handleCloseReceive,
    isCommandPaletteOpen,
    isSidebarOpen,
    handleCloseSidebar,
    activeTab,
    handleTabChange,
    mobileActiveView,
    handleBackToList,
  ]);

  return (
    <ErrorBoundary onLock={handleLock}>
      <SensitiveRevealProvider>
        <div className="safe-screen-fixed flex w-full bg-brand-bg text-on-surface overflow-hidden font-sans">
        <MobileSidebarBackdrop isOpen={isSidebarOpen} onClose={handleCloseSidebar} />

        <SidebarNavigation
          activeTab={activeTab}
          isOpen={isSidebarOpen}
          trashCount={trashItems.length}
          onTabChange={handleTabChange}
          onLock={handleLock}
          onNewItem={handleTriggerNew}
        />

        <main className="lg:ml-[240px] ml-0 flex-1 flex flex-col min-h-0 min-w-0 max-w-full overflow-hidden bg-brand-bg">
          <VaultStaleBanner
            isVisible={isVaultStale}
            onRefresh={() => { void refreshDatabaseAndClearStale(); }}
            onDismiss={clearVaultStale}
          />
          <TopBar
            activeTab={activeTab}
            searchQuery={searchQuery}
            profileName={profileName}
            profileAvatar={profileAvatar}
            onSearchChange={setSearchQuery}
            onOpenSidebar={handleOpenSidebar}
            onRefresh={handleManualRefresh}
            onOpenVaultStatus={handleOpenVaultStatus}
            onOpenProfile={handleOpenProfile}
            onLock={handleLock}
            fuzzyEnabled={fuzzyEnabled}
            onToggleFuzzy={setFuzzyEnabled}
            selectedTags={selectedTags}
            onToggleTag={toggleTag}
            onClearTags={clearTags}
            dateRange={dateRange}
            dateField={dateField}
            onDateFieldChange={setDateField}
            onChangeDateRange={updateDateRange}
            onClearDateRange={clearDateRange}
            onResetAdvancedFilters={resetAdvancedFilters}
            recentSearches={recentSearches}
            onRemoveRecentEntry={removeRecentEntry}
            onClearRecentSearches={clearRecent}
            onCommitSearch={commitSearch}
            alertCount={auditReport.weakCount + auditReport.reusedCount + (auditReport.unsecureHttpCount ?? 0)}
          />

          <UpdateNotificationBanner autoUpdate={autoUpdate} />

          <div
            className={`flex-1 min-h-0 flex flex-col ${
              activeTab === 'vault'
                ? 'overflow-y-auto lg:overflow-hidden overscroll-y-contain'
                : 'overflow-hidden'
            }`}
          >
            {activeTab === 'vault' && (
              <div className={mobileActiveView === 'detail' ? 'hidden lg:block shrink-0' : 'shrink-0'}>
                <OnboardingTour
                  tour={onboardingTour}
                  onNewItem={handleTriggerNew}
                  onNavigate={(tab) => handleTabChange(tab)}
                />
              </div>
            )}

            <MainContent
            activeTab={activeTab}
            selectedItem={selectedItem}
            mobileActiveView={mobileActiveView}
            filteredItems={filteredItems}
            filteredItemResults={filteredItemResults}
            activeItems={activeItems}
            trashItems={trashItems}
            filterFavoritesOnly={filterFavoritesOnly}
            favoriteCount={favoriteCount}
            loginCount={loginCount}
            cardCount={cardCount}
            secureNoteCount={secureNoteCount}
            passkeyCount={passkeyCount}
            identityCount={identityCount}
            selectedCategory={selectedCategory}
            auditReport={auditReport}
            profileName={profileName}
            copiedField={copiedField}
            score={score}
            isPasswordRevealed={isPasswordRevealed}
            isCardNumberRevealed={isCardNumRevealed}
            isCvvRevealed={isCvvRevealed}
            isPinRevealed={isPinRevealed}
            isPasskeyPrivateExponentRevealed={isPasskeyExpRevealed}
            totpCountdown={totpCountdown}
            autoLockDuration={autoLockDuration}
            onNewItem={handleTriggerNew}
            onOpenProfile={handleOpenProfile}
            onLock={handleLock}
            onOpenAudit={handleOpenAuditTab}
            onOpenGenerator={handleOpenGeneratorTab}
            onSetFavoritesOnly={setFilterFavoritesOnly}
            onSelectCategory={setSelectedCategory}
            onSelectDashboard={handleSelectDashboard}
            onBackToList={handleBackToList}
            onSelectItem={handleSelectItem}
            onSelectAuditItem={handleAuditSelectItem}
            onToggleFavorite={handleToggleFavorite}
            onEdit={handleTriggerEdit}
            onDelete={handleDeleteItem}
            onUpdateItemCategory={handleUpdateItemCategory}
            onToggleReveal={toggleReveal}
            onCopyText={handleCopyText}
            onDownloadAttachment={handleDownloadAttachment}
            onDatabaseChanged={refreshDatabase}
            onAutoLockDurationChange={handleAutoLockDurationChange}
            onNotify={showNotification}
            onEmptyTrash={handleEmptyTrash}
            onRestoreTrashItem={handleRestoreTrashItem}
            onDeleteTrashItemPermanently={handleDeleteTrashItemPermanently}
            tags={tags}
            folders={folders}
            smartFolders={smartFolders}
            smartFolderCounts={smartFolderCounts}
            selectedFolderId={selectedFolderId}
            activeSmartFolderId={activeSmartFolderId}
            onSelectFolder={setSelectedFolderId}
            onSelectSmartFolder={setActiveSmartFolderId}
            onCreateFolder={handleCreateFolder}
            onDeleteFolder={handleDeleteFolder}
            onCreateTag={createTag}
            onUpdateTag={updateTag}
            onDeleteTag={deleteTag}
            onItemsChange={handleItemsChange}
            onCreateSmartFolder={createSmartFolder}
            onDeleteSmartFolder={deleteSmartFolder}
            isAutofillMode={Boolean(pendingAutofillRequest)}
            autofillRequest={pendingAutofillRequest}
            onCancelAutofill={handleCancelAutofillRequest}
            onApproveAutofill={handleApproveAutofillRequest}
            onSecureShare={handleSecureShare}
          />
          </div>
        </main>

        {selectedItem === null && <FloatingVaultAction onNewItem={handleTriggerNew} />}

        <PrivacyShieldBackdrop
          visible={privacyShieldVisible}
          screenRecordingDetected={screenRecordingDetected}
        />

        <AppModals
          isVaultFormOpen={isVaultFormOpen}
          editingItem={editingItem}
          isProfileOpen={isProfileModalOpen}
          profileAvatar={profileAvatar}
          profileName={profileName}
          confirmConfig={confirmConfig}
          onCloseVaultForm={handleCloseVaultForm}
          onSaveVaultItem={handleSaveItem}
          onNotify={showNotification}
          onCloseProfile={handleCloseProfile}
          onSaveProfile={handleSaveProfile}
          onCancelConfirm={handleCloseConfirm}
          folders={folders}
          tags={tags}
          isShareOpen={isShareOpen}
          sharingItem={sharingItem}
          onCloseShare={handleCloseShare}
          isReceiveOpen={isReceiveOpen}
          receivedPayload={receivedPayload}
          onCloseReceive={handleCloseReceive}
          onImportShare={handleImportShare}
          isSharePasswordPromptOpen={handleIsSharePasswordPromptOpen}
          shareReceiveError={handleShareReceiveError}
          onSubmitSharePassword={handleSubmitSharePassword}
          onCancelSharePasswordPrompt={handleCancelSharePasswordPrompt}
        />

        <ExtensionPasskeyModal
          request={pendingPasskeyRequest}
          matchingRecords={matchingPasskeyRecords}
          busy={passkeyRequestBusy}
          errorMessage={passkeyRequestError}
          onApproveCreate={approvePasskeyCreate}
          onApproveGet={approvePasskeyGet}
          onFallbackToDevice={fallbackPasskeyToDevice}
          onCancel={cancelPasskeyRequest}
        />

        <CommandPalette
          isOpen={isCommandPaletteOpen}
          items={activeItems}
          copiedField={copiedField}
          onClose={() => setIsCommandPaletteOpen(false)}
          onSelectItem={handleSelectItem}
          onCopyText={handleCopyText}
          onNewItem={handleTriggerNew}
          onOpenAudit={handleOpenAuditTab}
          onOpenGenerator={handleOpenGeneratorTab}
          onFocusVaultSearch={handleFocusVaultSearchFromPalette}
          onLock={handleLock}
        />

        <CopiedToastNotification copiedField={copiedField} />
      </div>
    </SensitiveRevealProvider>
  </ErrorBoundary>
  );
}
