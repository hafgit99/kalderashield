/**
 * @file LanguageContext.tsx
 * @description React Context Provider for KalderaShield v7 multi-language support.
 * Features automatic browser/OS language detection, fallback resolution,
 * and dynamic RTL (Right-to-Left) document layout management.
 *
 * @license SPDX-License-Identifier: Apache-2.0
 */

import type { ReactNode} from 'react';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';

import {
  defaultLanguage,
  isRtlLanguage,
  languageStorageKey,
  supportedLanguages,
  translations,
  type LanguageCode,
  type TParams,
  type TranslationKey,
} from './translations';

export type TFunction = (
  key: TranslationKey,
  paramsOrFallback?: TParams | string,
  fallback?: string,
) => string;

interface LanguageContextValue {
  language: LanguageCode;
  setLanguage: (language: LanguageCode) => void;
  t: TFunction;
  isRtl: boolean;
}

// Used only when a component is rendered outside LanguageProvider (never in the
// app, but several component tests do it). LanguageProvider is what performs
// system-language detection and the English fallback.
const fallbackContext: LanguageContextValue = {
  language: defaultLanguage,
  setLanguage: () => {},
  t: (key, paramsOrFallback, fallback) =>
    translate(
      key,
      translations[defaultLanguage] as Record<string, string>,
      paramsOrFallback,
      fallback,
    ),
  isRtl: false,
};

const LanguageContext = createContext<LanguageContextValue>(fallbackContext);

/**
 * Replaces named `{placeholder}` tokens in a resolved string with params.
 */
function interpolate(template: string, params: TParams): string {
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    name in params ? String(params[name]) : match,
  );
}

/**
 * Resolves a translation key against a dictionary with `{placeholder}` interpolation.
 *
 * `paramsOrFallback` is overloaded for backward compatibility:
 * - `t(key, { name })` passes interpolation params.
 * - `t(key, 'fallback')` passes a literal fallback string.
 * - `t(key, { name }, 'fallback')` passes both.
 */
export function translate(
  key: string,
  dictionary: Record<string, string>,
  paramsOrFallback?: TParams | string,
  fallback?: string,
): string {
  const params = typeof paramsOrFallback === 'object' ? paramsOrFallback : undefined;
  const literalFallback = typeof paramsOrFallback === 'string' ? paramsOrFallback : fallback;

  const resolved = dictionary[key] ?? literalFallback ?? key;
  if (!params) return resolved;
  return interpolate(resolved, params);
}

/**
 * Picks the first supported language from the system/browser preference list.
 *
 * Region tags are reduced to their base language (`nl-BE` -> `nl`, `pt-BR` ->
 * `pt`), and the whole list is tried in order, because `navigator.language`
 * alone can be a language the app does not ship while a later entry is one it
 * does. Returns `null` when nothing matches.
 */
function detectSystemLanguage(): LanguageCode | null {
  if (typeof navigator === 'undefined') return null;
  const candidates = [
    ...(Array.isArray(navigator.languages) ? navigator.languages : []),
    navigator.language,
  ].filter(Boolean);

  for (const tag of candidates) {
    const base = tag.toLowerCase().split('-')[0];
    if (supportedLanguages.includes(base as LanguageCode)) {
      return base as LanguageCode;
    }
  }
  return null;
}

function readStoredLanguage(): LanguageCode {
  if (typeof window === 'undefined') return 'en';
  const storedLanguage = window.localStorage.getItem(languageStorageKey);
  if (storedLanguage && supportedLanguages.includes(storedLanguage as LanguageCode)) {
    return storedLanguage as LanguageCode;
  }
  // F-Droid review (v7.2.2): a Dutch phone started in Turkish. The system
  // language wins on first launch and English is the fallback, not Turkish.
  return detectSystemLanguage() ?? 'en';
}

interface LanguageProviderProps {
  children: ReactNode;
}

export function LanguageProvider({ children }: LanguageProviderProps) {
  const [language, setLanguageState] = useState<LanguageCode>(readStoredLanguage);

  const setLanguage = (nextLanguage: LanguageCode) => {
    setLanguageState(nextLanguage);
    // Persist only an explicit choice. A detected system language is not
    // written back, so the app keeps following the OS language until the user
    // picks one.
    try {
      window.localStorage.setItem(languageStorageKey, nextLanguage);
    } catch {
      // Restricted storage: the choice still applies for this session.
    }
  };

  const isRtl = isRtlLanguage(language);

  useEffect(() => {
    // Manage document language tag
    const langAttr = language === 'zh' ? 'zh-CN' : language === 'ar' ? 'ar-SA' : language;
    document.documentElement.lang = langAttr;

    // Manage RTL layout attribute
    if (isRtl) {
      document.documentElement.setAttribute('dir', 'rtl');
      document.documentElement.classList.add('rtl');
    } else {
      document.documentElement.setAttribute('dir', 'ltr');
      document.documentElement.classList.remove('rtl');
    }
  }, [language, isRtl]);

  const value = useMemo<LanguageContextValue>(() => {
    const dictionary = translations[language] as Record<string, string>;
    const defaultDictionary = translations[defaultLanguage] as Record<string, string>;
    const enDictionary = translations.en as Record<string, string>;

    return {
      language,
      setLanguage,
      t: (key, paramsOrFallback, fallback) => {
        const params = typeof paramsOrFallback === 'object' ? paramsOrFallback : undefined;
        const literalFallback = typeof paramsOrFallback === 'string' ? paramsOrFallback : fallback;

        if (dictionary[key] !== undefined) {
          return translate(key, dictionary, paramsOrFallback, fallback);
        }
        // English is the universal fallback for a missing key. The Turkish
        // dictionary is only consulted after it, for keys that exist nowhere
        // else yet.
        if (enDictionary[key] !== undefined) {
          return translate(key, enDictionary, paramsOrFallback, fallback);
        }
        if (defaultDictionary[key] !== undefined) {
          return translate(key, defaultDictionary, paramsOrFallback, fallback);
        }
        const missingFallback = literalFallback ?? key;
        return params ? interpolate(missingFallback, params) : missingFallback;
      },
      isRtl,
    };
  }, [language, isRtl]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
