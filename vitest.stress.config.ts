import { defineConfig } from 'vitest/config';

/**
 * Isolated stress & load testing suite for KalderaShield.
 *
 * Completely separate from `vitest.config.ts` so:
 *  - Normal CI unit/coverage runs (`npm run test:unit`, `npm run test:coverage`)
 *    and published test-count gates (`check-claims.cjs`) remain unaffected.
 *  - Stress suites run sequentially (`fileParallelism: false`) so latency and
 *    memory measurements are not distorted by sibling suites competing for CPU/RAM.
 *  - Zero real user vaults or Tauri native storage paths are ever touched.
 *
 * Run via:
 *   npm run test:stress:quick     (fast sanity stress pass)
 *   npm run test:stress           (standard realistic heavy load)
 *   npm run test:stress:heavy     (extreme load including 250 MB attachment)
 */
export default defineConfig({
  test: {
    include: ['tests/stress/**/*.stress.test.ts'],
    environment: 'node',
    fileParallelism: false,
    testTimeout: 300_000,
    hookTimeout: 120_000,
    reporters: ['default'],
  },
});
