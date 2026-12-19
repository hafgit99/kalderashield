/**
 * @file buildFlags.ts
 * @description Compile-time flags injected by Vite (`vite.config.ts`).
 *
 * These are constants of the produced bundle, not runtime settings: a build
 * either contains the update-check code paths or it does not.
 *
 * @license SPDX-License-Identifier: Apache-2.0
 */

/**
 * `true` when the build was produced with
 * `KALDERASHIELD_DISABLE_UPDATE_CHECK=1` (the F-Droid recipe sets it).
 *
 * The automatic and manual Android update checks are both hidden, and the
 * Rust `fetch_android_update_manifest` command refuses to make a request in
 * the same build.
 */
export const isUpdateCheckDisabledAtBuildTime =
  typeof __KALDERASHIELD_DISABLE_UPDATE_CHECK__ !== 'undefined' &&
  __KALDERASHIELD_DISABLE_UPDATE_CHECK__;
