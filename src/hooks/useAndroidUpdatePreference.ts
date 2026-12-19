/**
 * @file useAndroidUpdatePreference.ts
 * @description Persisted opt-in for the Android update check.
 *
 * F-Droid review (v7.2.2): the app contacted GitHub on every unlock with no
 * way to turn it off. The check is now off by default on Android and only
 * runs when the user enables it in Settings. Desktop keeps its own updater
 * and is not affected.
 *
 * The value lives in localStorage rather than the encrypted vault: it is a
 * non-secret preference that has to be readable before unlock. Instances of
 * the hook stay in sync through a same-tab custom event plus the cross-tab
 * `storage` event.
 *
 * @license SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';

export const ANDROID_UPDATE_PREFERENCE_KEY = 'KalderaShield_android_update_check';
const PREFERENCE_CHANGED_EVENT = 'kalderashield-android-update-preference-changed';

function readPreference(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(ANDROID_UPDATE_PREFERENCE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function useAndroidUpdatePreference(): {
  enabled: boolean;
  setEnabled: (next: boolean) => void;
} {
  const [enabled, setEnabledState] = useState(readPreference);

  useEffect(() => {
    const sync = () => setEnabledState(readPreference());
    window.addEventListener(PREFERENCE_CHANGED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(PREFERENCE_CHANGED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const setEnabled = useCallback((next: boolean) => {
    try {
      window.localStorage.setItem(ANDROID_UPDATE_PREFERENCE_KEY, String(next));
    } catch {
      // Storage may be unavailable; the session still sees the change below.
    }
    setEnabledState(next);
    window.dispatchEvent(new Event(PREFERENCE_CHANGED_EVENT));
  }, []);

  return { enabled, setEnabled };
}
