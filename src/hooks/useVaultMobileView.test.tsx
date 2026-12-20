/**
 * @vitest-environment jsdom
 */

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { resolveAndroidBackAction, useVaultMobileView } from './useVaultMobileView';

afterEach(() => {
  cleanup();
});

const baseBackState = {
  isVaultFormOpen: false,
  isProfileModalOpen: false,
  hasConfirmConfig: false,
  isSharePasswordPromptOpen: false,
  isShareOpen: false,
  isReceiveOpen: false,
  isCommandPaletteOpen: false,
  isSidebarOpen: false,
  activeTab: 'vault' as const,
  mobileActiveView: 'list' as const,
};

describe('useVaultMobileView', () => {
  it('starts on the list view', () => {
    const { result } = renderHook(() => useVaultMobileView({ setSelectedItem: vi.fn() }));

    expect(result.current.mobileActiveView).toBe('list');
  });

  it('selects the dashboard by clearing item selection and opening detail view', () => {
    const setSelectedItem = vi.fn();
    const { result } = renderHook(() => useVaultMobileView({ setSelectedItem }));

    act(() => result.current.selectDashboard());

    expect(setSelectedItem).toHaveBeenCalledWith(null);
    expect(result.current.mobileActiveView).toBe('detail');
  });

  it('returns to the list view', () => {
    const { result } = renderHook(() => useVaultMobileView({ setSelectedItem: vi.fn() }));

    act(() => result.current.setMobileActiveView('detail'));
    act(() => result.current.backToList());

    expect(result.current.mobileActiveView).toBe('list');
  });

  it('keeps the direct setter available for item selection flows', () => {
    const { result } = renderHook(() => useVaultMobileView({ setSelectedItem: vi.fn() }));

    act(() => result.current.setMobileActiveView('detail'));

    expect(result.current.mobileActiveView).toBe('detail');
  });
});

describe('resolveAndroidBackAction', () => {
  it('backgrounds the app from the vault list view even after saving selects an item', () => {
    const closedConfirmConfig = { isOpen: false };
    expect(
      resolveAndroidBackAction({ ...baseBackState, hasConfirmConfig: closedConfirmConfig.isOpen }),
    ).toBe('background-app');
  });

  it('returns to the list when viewing an item detail or dashboard on mobile', () => {
    expect(
      resolveAndroidBackAction({ ...baseBackState, mobileActiveView: 'detail' }),
    ).toBe('back-to-list');
  });

  it('returns to the vault tab from other tabs such as settings', () => {
    expect(
      resolveAndroidBackAction({ ...baseBackState, activeTab: 'settings' }),
    ).toBe('return-to-vault-tab');
  });

  it('prioritizes closing overlays before switching tabs or leaving detail view', () => {
    expect(
      resolveAndroidBackAction({
        ...baseBackState,
        activeTab: 'settings',
        mobileActiveView: 'detail',
        isVaultFormOpen: true,
      }),
    ).toBe('close-vault-form');
    expect(
      resolveAndroidBackAction({
        ...baseBackState,
        activeTab: 'settings',
        hasConfirmConfig: true,
      }),
    ).toBe('close-confirm');
    expect(
      resolveAndroidBackAction({
        ...baseBackState,
        activeTab: 'settings',
        isSidebarOpen: true,
      }),
    ).toBe('close-sidebar');
  });
});
