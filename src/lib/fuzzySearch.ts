/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Lightweight fuzzy / typo-tolerant search helpers for the KalderaShield
 * advanced search feature.
 *
 * The matcher is intentionally dependency-free and fast — the vault can
 * easily contain hundreds or thousands of items, and the search runs on
 * every keystroke. We therefore use a small, deterministic scoring
 * function instead of pulling in a heavy fuzzy library.
 *
 * Scoring rules (higher is better, > 0 means a match):
 *  - Exact substring match (case-insensitive)              → 100 + bonus
 *  - Subsequence match (chars in order, gaps allowed)      → 25 + density bonus
 *  - Approximate match (Damerau–Levenshtein, normalised)   →  0..20
 */

const MIN_QUERY_LENGTH_FOR_FUZZY = 3;
const APPROXIMATE_MATCH_MIN_SCORE = 0.55;
const FAST_CHAR_LIMIT = 512;

// Reusable scratch buffers to avoid per-window heap allocations during search.
// Safe in JS single-threaded execution; callers reset every touched entry before returning.
let matrixBuf = new Int32Array(64 * 64);
const daBuf = new Int32Array(FAST_CHAR_LIMIT);
const needleFreqBuf = new Int32Array(FAST_CHAR_LIMIT);
const windowFreqBuf = new Int32Array(FAST_CHAR_LIMIT);

function ensureMatrixBuffer(size: number): Int32Array {
  if (matrixBuf.length < size) {
    let nextSize = matrixBuf.length;
    while (nextSize < size) nextSize *= 2;
    matrixBuf = new Int32Array(nextSize);
  }
  return matrixBuf;
}

/**
 * Normalise a value for search: lower-case, trimmed, diacritics stripped.
 * Used for accent-insensitive matching (e.g. "gmail" matches "Gmáil").
 */
export function normalizeForSearch(value: string): string {
  if (!value) return '';
  const str = typeof value === 'string' ? value : String(value);
  let isAscii = true;
  for (let i = 0; i < str.length; i += 1) {
    if (str.charCodeAt(i) > 127) {
      isAscii = false;
      break;
    }
  }
  if (isAscii) {
    return str.toLowerCase().trim();
  }
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function isSubsequence(haystack: string, needle: string): boolean {
  if (!needle) return true;
  let hi = 0;
  for (let ni = 0; ni < needle.length; ni += 1) {
    const ch = needle.charAt(ni);
    const idx = haystack.indexOf(ch, hi);
    if (idx === -1) return false;
    hi = idx + 1;
  }
  return true;
}

/**
 * Slice-free Brill & Moore Damerau–Levenshtein distance backed by a flat
 * reusable Int32Array matrix. Preserves exact metric semantics of the
 * reference implementation while eliminating per-call allocations.
 */
function damerauLevenshteinCore(
  a: string,
  aStart: number,
  aLen: number,
  b: string,
  bStart: number,
  bLen: number,
): number {
  if (aLen === 0) return bLen;
  if (bLen === 0) return aLen;

  let useFastDa = true;
  for (let i = 0; i < aLen; i += 1) {
    if (a.charCodeAt(aStart + i) >= FAST_CHAR_LIMIT) {
      useFastDa = false;
      break;
    }
  }

  const rows = aLen + 2;
  const cols = bLen + 2;
  const d = ensureMatrixBuffer(rows * cols);
  const inf = aLen + bLen;

  d[0] = inf;
  for (let i = 0; i <= aLen; i += 1) {
    const rowOff = (i + 1) * cols;
    d[rowOff + 1] = i;
    d[rowOff] = inf;
  }
  for (let j = 0; j <= bLen; j += 1) {
    d[cols + j + 1] = j;
    d[j + 1] = inf;
  }

  if (useFastDa) {
    for (let i = 1; i <= aLen; i += 1) {
      let db = 0;
      const aCode = a.charCodeAt(aStart + i - 1);
      const rowCur = (i + 1) * cols;
      const rowPrev = i * cols;
      for (let j = 1; j <= bLen; j += 1) {
        const bCode = b.charCodeAt(bStart + j - 1);
        const k = bCode < FAST_CHAR_LIMIT ? daBuf[bCode]! : 0;
        const l = db;
        let cost = 1;
        if (aCode === bCode) {
          cost = 0;
          db = j;
        }
        const sub = d[rowPrev + j]! + cost;
        const ins = d[rowCur + j]! + 1;
        const del = d[rowPrev + j + 1]! + 1;
        const trans = d[k * cols + l]! + (i - k - 1) + 1 + (j - l - 1);
        let best = sub < ins ? sub : ins;
        if (del < best) best = del;
        if (trans < best) best = trans;
        d[rowCur + j + 1] = best;
      }
      daBuf[aCode] = i;
    }
    for (let i = 0; i < aLen; i += 1) {
      daBuf[a.charCodeAt(aStart + i)] = 0;
    }
  } else {
    const da = new Map<number, number>();
    for (let i = 1; i <= aLen; i += 1) {
      let db = 0;
      const aCode = a.charCodeAt(aStart + i - 1);
      const rowCur = (i + 1) * cols;
      const rowPrev = i * cols;
      for (let j = 1; j <= bLen; j += 1) {
        const bCode = b.charCodeAt(bStart + j - 1);
        const k = da.get(bCode) ?? 0;
        const l = db;
        let cost = 1;
        if (aCode === bCode) {
          cost = 0;
          db = j;
        }
        const sub = d[rowPrev + j]! + cost;
        const ins = d[rowCur + j]! + 1;
        const del = d[rowPrev + j + 1]! + 1;
        const trans = d[k * cols + l]! + (i - k - 1) + 1 + (j - l - 1);
        let best = sub < ins ? sub : ins;
        if (del < best) best = del;
        if (trans < best) best = trans;
        d[rowCur + j + 1] = best;
      }
      da.set(aCode, i);
    }
  }

  return d[(aLen + 1) * cols + (bLen + 1)]!;
}

/**
 * Damerau–Levenshtein distance — supports adjacent transpositions which
 * the classic Levenshtein algorithm does not. This is what catches
 * most typing mistakes like "githbu" → "github".
 *
 * Reference: Brill & Moore (2000) — improved Damerau–Levenshtein.
 */
export function damerauLevenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  return damerauLevenshteinCore(a, 0, a.length, b, 0, b.length);
}

/**
 * Normalised similarity in the range [0, 1] where 1 means identical
 * strings. Uses Damerau–Levenshtein distance relative to the longer
 * of the two strings.
 */
export function approximateSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const distance = damerauLevenshteinDistance(a, b);
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - distance / maxLen;
}

/**
 * Find the leftmost sliding window of length `needle.length` with the
 * highest Damerau–Levenshtein similarity >= APPROXIMATE_MATCH_MIN_SCORE.
 * Uses an exact O(1)-per-shift character-multiset lower bound so windows
 * that cannot beat the current best distance never invoke the DP matrix.
 */
function findBestApproximateWindow(
  haystack: string,
  needle: string,
): { bestSim: number; bestIdx: number } {
  const window = needle.length;
  const limit = haystack.length - window;
  if (limit < 0) {
    return { bestSim: 0, bestIdx: -1 };
  }
  if (limit === 0) {
    const sim = approximateSimilarity(haystack, needle);
    return sim >= APPROXIMATE_MATCH_MIN_SCORE
      ? { bestSim: sim, bestIdx: 0 }
      : { bestSim: 0, bestIdx: -1 };
  }

  let maxDist = Math.floor(window * (1 - APPROXIMATE_MATCH_MIN_SCORE) + 1e-9);
  while (maxDist >= 0 && 1 - maxDist / window < APPROXIMATE_MATCH_MIN_SCORE) {
    maxDist -= 1;
  }
  if (maxDist < 0) {
    return { bestSim: 0, bestIdx: -1 };
  }

  let bestDist = maxDist + 1;
  let bestIdx = -1;

  let allNeedleFast = true;
  for (let i = 0; i < window; i += 1) {
    if (needle.charCodeAt(i) >= FAST_CHAR_LIMIT) {
      allNeedleFast = false;
      break;
    }
  }

  if (allNeedleFast) {
    for (let i = 0; i < window; i += 1) {
      const code = needle.charCodeAt(i);
      needleFreqBuf[code] = (needleFreqBuf[code] ?? 0) + 1;
    }

    let common = 0;
    for (let i = 0; i < window; i += 1) {
      const code = haystack.charCodeAt(i);
      if (code < FAST_CHAR_LIMIT) {
        const cur = windowFreqBuf[code]!;
        if (cur < needleFreqBuf[code]!) common += 1;
        windowFreqBuf[code] = cur + 1;
      }
    }

    let winStart = 0;
    for (let i = 0; i <= limit; i += 1) {
      if (i > 0) {
        const outCode = haystack.charCodeAt(i - 1);
        if (outCode < FAST_CHAR_LIMIT) {
          const cur = windowFreqBuf[outCode]!;
          if (cur <= needleFreqBuf[outCode]!) common -= 1;
          windowFreqBuf[outCode] = cur - 1;
        }
        const inCode = haystack.charCodeAt(i + window - 1);
        if (inCode < FAST_CHAR_LIMIT) {
          const cur = windowFreqBuf[inCode]!;
          if (cur < needleFreqBuf[inCode]!) common += 1;
          windowFreqBuf[inCode] = cur + 1;
        }
        winStart = i;
      }

      if (window - common < bestDist) {
        const dist = damerauLevenshteinCore(haystack, i, window, needle, 0, window);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
          // Branch 1 already handled exact substrings (dist === 0), so
          // dist === 1 is strictly optimal and preserves leftmost tie-break.
          if (bestDist <= 1) break;
        }
      }
    }

    for (let i = 0; i < window; i += 1) {
      needleFreqBuf[needle.charCodeAt(i)] = 0;
      const hCode = haystack.charCodeAt(winStart + i);
      if (hCode < FAST_CHAR_LIMIT) windowFreqBuf[hCode] = 0;
    }
  } else {
    const needleFreq = new Map<number, number>();
    for (let i = 0; i < window; i += 1) {
      const code = needle.charCodeAt(i);
      needleFreq.set(code, (needleFreq.get(code) ?? 0) + 1);
    }

    const windowFreq = new Map<number, number>();
    let common = 0;
    for (let i = 0; i < window; i += 1) {
      const code = haystack.charCodeAt(i);
      const target = needleFreq.get(code) ?? 0;
      const cur = windowFreq.get(code) ?? 0;
      if (cur < target) common += 1;
      windowFreq.set(code, cur + 1);
    }

    for (let i = 0; i <= limit; i += 1) {
      if (i > 0) {
        const outCode = haystack.charCodeAt(i - 1);
        const outTarget = needleFreq.get(outCode) ?? 0;
        const outCur = windowFreq.get(outCode) ?? 0;
        if (outCur <= outTarget && outTarget > 0) common -= 1;
        windowFreq.set(outCode, outCur - 1);

        const inCode = haystack.charCodeAt(i + window - 1);
        const inTarget = needleFreq.get(inCode) ?? 0;
        const inCur = windowFreq.get(inCode) ?? 0;
        if (inCur < inTarget) common += 1;
        windowFreq.set(inCode, inCur + 1);
      }

      if (window - common < bestDist) {
        const dist = damerauLevenshteinCore(haystack, i, window, needle, 0, window);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
          if (bestDist <= 1) break;
        }
      }
    }
  }

  if (bestIdx === -1) {
    return { bestSim: 0, bestIdx: -1 };
  }
  return { bestSim: 1 - bestDist / window, bestIdx };
}

export interface FuzzyScore {
  /** Aggregate score, higher is better. 0 means "not a match". */
  score: number;
  /** Start index of the matched range in the original haystack (-1 if unknown). */
  matchStart: number;
  /** End index of the matched range in the original haystack (-1 if unknown). */
  matchEnd: number;
  /** The specific matched field, useful for highlighting. Set by scoreMultiField. */
  matchedField: 'title' | 'username' | 'url' | 'notes' | null;
}

const emptyScore: FuzzyScore = { score: 0, matchStart: -1, matchEnd: -1, matchedField: null };

/**
 * Compute a fuzzy score for a single haystack field against a query.
 * Returns score = 0 if the field does not match. The caller is
 * responsible for setting `matchedField`.
 */
export function scoreField(
  value: string,
  query: string,
  preNormalizedQuery = false,
): FuzzyScore {
  if (!value) return emptyScore;
  if (!query) {
    return { score: 1, matchStart: 0, matchEnd: 0, matchedField: null };
  }

  const needle = preNormalizedQuery ? query : normalizeForSearch(query);
  if (!needle) {
    return { score: 1, matchStart: 0, matchEnd: 0, matchedField: null };
  }

  const haystack = normalizeForSearch(value);

  // 1) Exact substring match — strongest signal.
  const idx = haystack.indexOf(needle);
  if (idx !== -1) {
    const len = needle.length;
    const prefixBonus = idx === 0 ? 25 : 0;
    const lengthBonus = Math.max(0, 10 - Math.floor(haystack.length / 8));
    return {
      score: 100 + prefixBonus + lengthBonus,
      matchStart: idx,
      matchEnd: idx + len,
      matchedField: null,
    };
  }

  // 2) Subsequence match — useful for short queries across longer fields.
  if (isSubsequence(haystack, needle)) {
    const density = needle.length / Math.max(haystack.length, 1);
    return {
      score: 25 + Math.round(density * 30),
      matchStart: -1,
      matchEnd: -1,
      matchedField: null,
    };
  }

  // 3) Approximate (Damerau–Levenshtein) match — only for longer queries
  //    to avoid noisy matches.
  if (needle.length >= MIN_QUERY_LENGTH_FOR_FUZZY) {
    const { bestSim, bestIdx } = findBestApproximateWindow(haystack, needle);
    if (bestSim >= APPROXIMATE_MATCH_MIN_SCORE) {
      return {
        score: Math.round(bestSim * 20),
        matchStart: bestIdx,
        matchEnd: bestIdx === -1 ? -1 : bestIdx + needle.length,
        matchedField: null,
      };
    }
  }

  return emptyScore;
}

/**
 * Aggregate fuzzy score across multiple fields. The strongest matching
 * field wins, with a small bonus when multiple fields match (so a query
 * that hits the title and the username ranks higher than a single hit).
 */
export interface FuzzyFieldInput {
  field: 'title' | 'username' | 'url' | 'notes';
  value: string;
}

export function scoreMultiField(fields: FuzzyFieldInput[], query: string): FuzzyScore {
  let best: FuzzyScore = { score: 0, matchStart: -1, matchEnd: -1, matchedField: null };
  let hits = 0;
  const needle = query ? normalizeForSearch(query) : '';

  for (const f of fields) {
    if (!f.value) continue;
    const s = scoreField(f.value, needle, true);
    if (s.score > best.score) {
      best = { ...s, matchedField: f.field };
    }
    if (s.score > 0) hits += 1;
  }

  if (best.score > 0) {
    // Small bonus for title hits — usually what the user remembers.
    if (best.matchedField === 'title') best.score += 5;
    // Bonus when more than one field matches — strong relevance signal.
    if (hits > 1) best.score += 3;
  }

  return best;
}

/**
 * Convenience predicate: does this score count as a match?
 */
export function isFuzzyMatch(score: FuzzyScore): boolean {
  return score.score > 0;
}

