import { useState } from 'react';

import type { ActiveTab, VaultItem } from '../types';

type MobileActiveView = 'list' | 'detail';

export interface AndroidBackState {
  isVaultFormOpen: boolean;
  isProfileModalOpen: boolean;
  hasConfirmConfig: boolean;
  isSharePasswordPromptOpen: boolean;
  isShareOpen: boolean;
  isReceiveOpen: boolean;
  isCommandPaletteOpen: boolean;
  isSidebarOpen: boolean;
  activeTab: ActiveTab;
  mobileActiveView: MobileActiveView;
}

export type AndroidBackAction =
  | 'close-vault-form'
  | 'close-profile'
  | 'close-confirm'
  | 'cancel-share-password'
  | 'close-share'
  | 'close-receive'
  | 'close-command-palette'
  | 'close-sidebar'
  | 'return-to-vault-tab'
  | 'back-to-list'
  | 'background-app';

/**
 * Determines what Android Back should do from the unlocked workspace.
 *
 * Importantly, staying on `vault` + `list` MUST return `'background-app'`
 * even when `selectedItem` is non-null (saving a new entry selects it while
 * keeping mobile on the list view). Previously checking `selectedItem !== null`
 * trapped Back in an endless no-op after Save.
 */
export function resolveAndroidBackAction(state: AndroidBackState): AndroidBackAction {
  if (state.isVaultFormOpen) return 'close-vault-form';
  if (state.isProfileModalOpen) return 'close-profile';
  if (state.hasConfirmConfig) return 'close-confirm';
  if (state.isSharePasswordPromptOpen) return 'cancel-share-password';
  if (state.isShareOpen) return 'close-share';
  if (state.isReceiveOpen) return 'close-receive';
  if (state.isCommandPaletteOpen) return 'close-command-palette';
  if (state.isSidebarOpen) return 'close-sidebar';
  if (state.activeTab !== 'vault') return 'return-to-vault-tab';
  if (state.mobileActiveView === 'detail') return 'back-to-list';
  return 'background-app';
}

interface UseVaultMobileViewOptions {
  setSelectedItem: (item: VaultItem | null) => void;
}

export function useVaultMobileView({ setSelectedItem }: UseVaultMobileViewOptions) {
  const [mobileActiveView, setMobileActiveView] = useState<MobileActiveView>('list');

  const selectDashboard = () => {
    setSelectedItem(null);
    setMobileActiveView('detail');
  };

  const backToList = () => {
    setMobileActiveView('list');
  };

  return {
    mobileActiveView,
    setMobileActiveView,
    selectDashboard,
    backToList,
  };
}
