/**
 * @vitest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  ANDROID_UPDATE_PREFERENCE_KEY,
  useAndroidUpdatePreference,
} from './useAndroidUpdatePreference';

describe('useAndroidUpdatePreference', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('is off by default', () => {
    const { result } = renderHook(() => useAndroidUpdatePreference());
    expect(result.current.enabled).toBe(false);
  });

  it('reads a stored opt-in', () => {
    window.localStorage.setItem(ANDROID_UPDATE_PREFERENCE_KEY, 'true');
    const { result } = renderHook(() => useAndroidUpdatePreference());
    expect(result.current.enabled).toBe(true);
  });

  it('persists changes', () => {
    const { result } = renderHook(() => useAndroidUpdatePreference());

    act(() => result.current.setEnabled(true));

    expect(result.current.enabled).toBe(true);
    expect(window.localStorage.getItem(ANDROID_UPDATE_PREFERENCE_KEY)).toBe('true');
  });

  it('keeps separate instances in sync', () => {
    const first = renderHook(() => useAndroidUpdatePreference());
    const second = renderHook(() => useAndroidUpdatePreference());

    act(() => first.result.current.setEnabled(true));

    expect(second.result.current.enabled).toBe(true);
  });

  it('follows a cross-tab storage event', () => {
    const { result } = renderHook(() => useAndroidUpdatePreference());

    act(() => {
      window.localStorage.setItem(ANDROID_UPDATE_PREFERENCE_KEY, 'true');
      window.dispatchEvent(
        new StorageEvent('storage', { key: ANDROID_UPDATE_PREFERENCE_KEY }),
      );
    });

    expect(result.current.enabled).toBe(true);
  });
});
