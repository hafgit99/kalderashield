import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(({ command, mode }) => {
  const tauriHost = process.env.TAURI_DEV_HOST;
  const tauriDebug = process.env.TAURI_ENV_DEBUG === 'true' || process.env.TAURI_ENV_DEBUG === '1';
  const isDebugBuild = mode !== 'production' || tauriDebug;
  // Android builds use native Rust Argon2id and native app-private disk storage
  // rather than browser WASM fallbacks (wa-sqlite / argon2-browser). Excluding
  // those web-only prebuilt WASM assets shrinks the APK by ~1.75 MB and enables
  // 100% source-only builds (e.g., F-Droid) with zero prebuilt WASM blobs.
  const isAndroidNativeBuild =
    process.env.TAURI_ENV_PLATFORM === 'android' ||
    process.env.KALDERASHIELD_ANDROID_NATIVE_ONLY === '1';

  return {
    plugins: [
      react(),
      tailwindcss(),
      ...(isAndroidNativeBuild
        ? [
            {
              name: 'android-native-only-wasm-stub',
              enforce: 'pre' as const,
              resolveId(source: string) {
                if (
                  source === 'wa-sqlite' ||
                  source.startsWith('wa-sqlite/') ||
                  source === 'argon2-browser' ||
                  source.startsWith('argon2-browser/')
                ) {
                  return `\0kalderashield-android-native-stub:${source}`;
                }
                return null;
              },
              load(id: string) {
                if (!id.startsWith('\0kalderashield-android-native-stub:')) {
                  return null;
                }
                if (id.endsWith('?url') || id.includes('.wasm')) {
                  return 'export default "";';
                }
                if (id.includes('argon2-browser')) {
                  return [
                    'export const ArgonType = { Argon2d: 0, Argon2i: 1, Argon2id: 2 };',
                    'export async function hash() { throw new Error("argon2-native-rust-required-on-android"); }',
                    'export default { ArgonType, hash };',
                  ].join('\n');
                }
                return [
                  'const err = () => { throw new Error("wa-sqlite-android-webview-wasm-memory-unsupported"); };',
                  'export const Factory = err;',
                  'export class IDBMinimalVFS { constructor() { err(); } }',
                  'export default async function () { err(); }',
                ].join('\n');
              },
            },
          ]
        : []),
      // ── DEV-ONLY CSP RELAX (screenshots/dev workflow) ──
      // index.html'deki meta CSP `style-src 'self'` Vite'ın dev <style>
      // enjeksiyonlarını bloklar. Bu hook YALNIZCA `tauri dev`/`vite dev`
      // sırasında (command === 'serve') etkindir; `vite build` çıktısına
      // (production) hiçbir şekilde dokunmaz.
      ...(command === 'serve'
        ? [
            {
              name: 'dev-csp-relax',
              transformIndexHtml: {
                order: 'pre' as const,
                handler(html: string): string {
                  return html.replace(
                    "style-src 'self'",
                    "style-src 'self' 'unsafe-inline'"
                  );
                },
              },
            },
          ]
        : []),
    ],
    clearScreen: false,
    // The F-Droid recipe builds with KALDERASHIELD_DISABLE_UPDATE_CHECK=1 so
    // the app never contacts GitHub for an update it cannot install anyway.
    define: {
      __KALDERASHIELD_DISABLE_UPDATE_CHECK__: JSON.stringify(
        process.env.KALDERASHIELD_DISABLE_UPDATE_CHECK === '1',
      ),
    },
    cacheDir: process.env.VITE_CACHE_DIR || path.resolve(import.meta.dirname, '.vite'),
    envPrefix: ['VITE_', 'TAURI_ENV_*'],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      port: 3000,
      strictPort: true,
      host: tauriHost || '127.0.0.1',
      hmr: tauriHost
        ? {
            protocol: 'ws',
            host: tauriHost,
            port: 3001,
          }
        : process.env.DISABLE_HMR !== 'true',
      watch:
        process.env.DISABLE_HMR === 'true'
          ? null
          : {
              ignored: ['**/src-tauri/**'],
            },
    },
    build: {
      // safari13: Vite 8 (rolldown/esbuild transpile) cannot lower destructuring to safari13.
      // Tauri v2 requires macOS 10.15+ (Safari 14+); safari15 is a safe modern floor for all
      // non-Windows webviews (WKWebView / webkit2gtk).
      target: process.env.TAURI_ENV_PLATFORM === 'windows' ? 'chrome105' : 'safari15',
      minify: isDebugBuild ? false : ('esbuild' as const),
      sourcemap: isDebugBuild,
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return;

            if (id.includes('argon2-browser')) {
              return 'argon2-vendor';
            }

            if (id.includes('zxcvbn')) {
              return 'zxcvbn-vendor';
            }

            if (id.includes('react') || id.includes('scheduler')) {
              return 'react-vendor';
            }

            if (id.includes('lucide-react') || id.includes('lucide')) {
              return 'icons-vendor';
            }

            if (id.includes('@tauri-apps')) {
              return 'tauri-vendor';
            }

            return 'vendor';
          },
        },
      },
    },
    esbuild: isDebugBuild
      ? undefined
      : {
          drop: ['console', 'debugger'],
        },
  };
});
