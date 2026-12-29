import { beforeAll, describe, expect, it } from 'vitest';
import {
  assertIsolatedStressEnvironment,
  captureMemoryMb,
  getStressLimits,
  recordStressMetric,
} from './helpers/stressHarness';
import {
  extractRegistrableDomain,
  isSameRegistrableDomain,
  isSuspiciousIdnHostname,
} from '../../src-extension/psl-utils';

const { profile, limits } = getStressLimits();

const HOST_CORPUS: readonly { host: string; expected: string }[] = [
  { host: 'accounts.github.com', expected: 'github.com' },
  { host: 'login.facebook.co.uk', expected: 'facebook.co.uk' },
  { host: 'sub.deep.banka.com.tr', expected: 'banka.com.tr' },
  { host: 'my-project.github.io', expected: 'my-project.github.io' },
  { host: 'www.www.ck', expected: 'www.ck' },
  { host: 'foo.bar.ck', expected: 'foo.bar.ck' },
  { host: 'github.com.verify-account.net', expected: 'verify-account.net' },
  { host: 'signin.aws.amazon.com', expected: 'amazon.com' },
  { host: 'xn--pple-43d.com', expected: 'xn--pple-43d.com' },
  { host: 'a.b.c.d.e.f.example.org.au', expected: 'example.org.au' },
];

describe(`Stres Testi — Tarayıcı Eklentisi PSL ve Kimlik Avı Kalkanı (${profile})`, () => {
  beforeAll(() => {
    assertIsolatedStressEnvironment();
  });

  it(`performs ${limits.pslLookups} PSL registrable-domain and phishing checks without slowing down`, () => {
    const memBefore = captureMemoryMb();
    const start = performance.now();
    let suspiciousCount = 0;
    let phishingBlocked = 0;

    for (let i = 0; i < limits.pslLookups; i++) {
      const sample = HOST_CORPUS[i % HOST_CORPUS.length];
      if (!sample) continue;
      const resolved = extractRegistrableDomain(sample.host);
      expect(resolved).toBe(sample.expected);

      if (isSuspiciousIdnHostname(sample.host)) {
        suspiciousCount += 1;
      }
      if (i % 10 === 0) {
        const same = isSameRegistrableDomain(
          'https://github.com/login',
          'https://github.com.verify-account.net/login',
        );
        expect(same).toBe(false);
        phishingBlocked += 1;
      }
    }

    const durationMs = Math.round(performance.now() - start);
    const memAfter = captureMemoryMb();
    const rate = Math.round((limits.pslLookups / Math.max(durationMs, 1)) * 1000);

    expect(suspiciousCount).toBeGreaterThan(0);
    expect(phishingBlocked).toBeGreaterThan(0);

    recordStressMetric({
      suite: 'extension-psl',
      scenario: `psl-domain-guard-${limits.pslLookups}`,
      status: 'pass',
      durationMs,
      throughput: `${rate} kontrol/sn`,
      memoryBeforeMb: memBefore,
      memoryAfterMb: memAfter,
      memoryDeltaRssMb: Math.round((memAfter.rssMb - memBefore.rssMb) * 100) / 100,
      notes: `${limits.pslLookups} alan adı kontrolü (.co.uk, .com.tr, .github.io, !www.ck, punycode dahil).`,
    });
  });
});
