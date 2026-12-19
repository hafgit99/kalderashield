/// <reference types="vite/client" />

/** Injected by `vite.config.ts` from `KALDERASHIELD_DISABLE_UPDATE_CHECK`. */
declare const __KALDERASHIELD_DISABLE_UPDATE_CHECK__: boolean;

declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown;
  }
}

