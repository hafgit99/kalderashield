/**
 * @file updater.ts
 * @description Safe Tauri v2 Auto-Updater service for KalderaShield.
 * Provides check, download, verification, and restart routines with fallback for web/mobile.
 *
 * @license Apache-2.0
 */

import { check, type Update, type DownloadEvent } from '@tauri-apps/plugin-updater';
import { getVersion } from '@tauri-apps/api/app';
import { invoke } from '@tauri-apps/api/core';
import { isDesktopAppUpdaterSupported, isDesktopRuntime, currentUpdatePlatform } from './environment';

export interface AppUpdateInfo {
  currentVersion: string;
  version: string;
  body?: string;
  date?: string;
  /**
   * Platforms in this release that are published without an operating-system
   * code signature, as declared by the release pipeline in the manifest's
   * `unsigned_platforms` field.
   *
   * Optional because the field is absent from a manifest that declares no
   * unsigned platform: absence means "everything here is signed".
   */
  unsignedPlatforms?: string[];
  /**
   * True when the build being offered for THIS platform carries no
   * operating-system code signature.
   *
   * The payload is still verified: the Tauri minisign signature is checked
   * against the public key in `tauri.conf.json` before anything is installed.
   * What is missing is publisher identity at the operating-system level, which
   * is what Windows SmartScreen and macOS Gatekeeper look for. The user is
   * told, rather than left to discover it as a warning dialog mid-install.
   */
  isUnsignedBuild?: boolean;
}

export interface UpdateDownloadProgress {
  total?: number;
  downloaded: number;
  percent: number;
}

let activeUpdateInstance: Update | null = null;

export interface CheckAppUpdateResult {
  supported: boolean;
  hasUpdate: boolean;
  updateInfo?: AppUpdateInfo;
  error?: string;
  errorKey?: string;
}

/**
 * Returns the running application version at runtime (from the Tauri runtime metadata),
 * or an empty string when the version is unavailable (web/mobile fallback, or the
 * runtime query fails). Never throws — callers can safely render the result.
 */
export async function getAppVersion(): Promise<string> {
  if (typeof window === 'undefined' || !isDesktopRuntime()) return '';
  try {
    return (await getVersion()) || '';
  } catch {
    return '';
  }
}

/**
 * Describes an available update, including whether the offered build carries
 * an operating-system code signature.
 *
 * The `unsigned_platforms` field is written by the release pipeline into the
 * updater manifest. The Tauri updater ignores it (serde does not use
 * `deny_unknown_fields` on the release struct), so it is read here from the
 * raw manifest and turned into something the UI can state plainly.
 */
function describeUpdate(update: Update): AppUpdateInfo {
  const raw = update.rawJson as { unsigned_platforms?: unknown } | undefined;
  const declared = Array.isArray(raw?.unsigned_platforms)
    ? raw.unsigned_platforms.filter((value): value is string => typeof value === 'string')
    : [];
  const platform = currentUpdatePlatform();

  return {
    currentVersion: update.currentVersion,
    version: update.version,
    body: update.body,
    date: update.date,
    unsignedPlatforms: declared,
    isUnsignedBuild: platform !== null && declared.includes(platform),
  };
}

/**
 * Returns true when running inside a store-managed package (e.g. Microsoft Store MSIX)
 * where external self-updating is prohibited by store certification policy.
 */
async function isStoreManagedInstall(): Promise<boolean> {
  try {
    const result = await invoke<boolean>('is_store_managed_install');
    return result === true;
  } catch {
    return false;
  }
}

/**
 * Checks if a newer version of the desktop application is available on the update endpoint.
 */
export async function checkAppUpdate(): Promise<CheckAppUpdateResult> {
  if (!isDesktopAppUpdaterSupported()) {
    return { supported: false, hasUpdate: false };
  }

  if (await isStoreManagedInstall()) {
    return { supported: false, hasUpdate: false };
  }

  try {
    const update = await check();
    if (!update) {
      activeUpdateInstance = null;
      return { supported: true, hasUpdate: false };
    }

    activeUpdateInstance = update;
    return {
      supported: true,
      hasUpdate: true,
      updateInfo: describeUpdate(update),
    };
  } catch (err: unknown) {
    const rawError = err instanceof Error ? err.message : String(err);
    let errorKey: string | undefined;

    if (rawError.includes('Could not fetch a valid release JSON') || rawError.includes('404')) {
      errorKey = 'settings.updates.errorNotFound';
    }

    return {
      supported: true,
      hasUpdate: false,
      error: rawError,
      errorKey,
    };
  }
}

/**
 * Downloads and installs the pending update.
 */
export async function downloadAndApplyUpdate(
  onProgress?: (progress: UpdateDownloadProgress) => void
): Promise<{ success: boolean; error?: string }> {
  if (!isDesktopAppUpdaterSupported()) {
    return { success: false, error: 'Updater is only available on desktop.' };
  }

  try {
    let update = activeUpdateInstance;
    if (!update) {
      if (await isStoreManagedInstall()) {
        return { success: false, error: 'Updates are managed automatically by Microsoft Store.' };
      }
      const checkResult = await check();
      if (!checkResult) {
        return { success: false, error: 'No update available to download.' };
      }
      update = checkResult;
      activeUpdateInstance = update;
    }

    // Hybrid Post-Quantum update gate: when `src-tauri/pq-release-pubkey.txt`
    // pins a FIPS 204 ML-DSA-65 public key, require `latest.json.pqsig` to
    // verify BEFORE Tauri downloads/verifies the classical Ed25519 Minisign bundle.
    const pqOutcome = await invoke<{ enforced?: boolean; verified?: boolean; algorithm?: string } | undefined>(
      'verify_desktop_update_pq_signature',
    );
    if (pqOutcome?.enforced && !pqOutcome.verified) {
      return {
        success: false,
        error: 'Post-quantum ML-DSA-65 update signature verification failed.',
      };
    }

    let totalBytes = 0;
    let downloadedBytes = 0;

    await update.downloadAndInstall((event: DownloadEvent) => {
      if (event.event === 'Started') {
        totalBytes = event.data.contentLength ?? 0;
        downloadedBytes = 0;
        onProgress?.({
          total: totalBytes,
          downloaded: 0,
          percent: 0,
        });
      } else if (event.event === 'Progress') {
        downloadedBytes += event.data.chunkLength;
        const percent = totalBytes > 0 ? Math.min(100, Math.round((downloadedBytes / totalBytes) * 100)) : 0;
        onProgress?.({
          total: totalBytes,
          downloaded: downloadedBytes,
          percent,
        });
      } else if (event.event === 'Finished') {
        onProgress?.({
          total: totalBytes,
          downloaded: totalBytes || downloadedBytes,
          percent: 100,
        });
      }
    });

    return { success: true };
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    return { success: false, error: errorMessage };
  }
}

/**
 * Restarts the application to complete the update installation.
 */
export async function restartApplication(): Promise<void> {
  if (!isDesktopAppUpdaterSupported()) {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
    return;
  }

  try {
    await invoke('restart_app');
  } catch (error) {
    console.error('Failed to restart app via tauri command:', error);
  }
}
