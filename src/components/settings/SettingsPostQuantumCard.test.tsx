/**
 * @vitest-environment jsdom
 */

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { LanguageProvider } from '../../i18n/LanguageContext';
import { languageStorageKey } from '../../i18n/translations';
import { SettingsPostQuantumCard } from './SettingsPostQuantumCard';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('SettingsPostQuantumCard', () => {
  it('renders all four post-quantum protection layers in Turkish by default', () => {
    render(
      <LanguageProvider>
        <SettingsPostQuantumCard />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('settings-pqc-card')).toBeTruthy();
    expect(screen.getByText('Kuantum Sonrası Güvenlik (PQC)')).toBeTruthy();
    expect(screen.getByText('NIST FIPS 203 / 204')).toBeTruthy();
    expect(screen.getByTestId('pqc-layer-vault')).toBeTruthy();
    expect(screen.getByTestId('pqc-layer-tls')).toBeTruthy();
    expect(screen.getByTestId('pqc-layer-sig')).toBeTruthy();
    expect(screen.getByTestId('pqc-layer-passkey')).toBeTruthy();
    expect(screen.getAllByText('Aktif')).toHaveLength(3);
    expect(screen.getByText('W3C Standart')).toBeTruthy();
  });

  it('renders localized post-quantum security details in English', () => {
    window.localStorage.setItem(languageStorageKey, 'en');

    render(
      <LanguageProvider>
        <SettingsPostQuantumCard />
      </LanguageProvider>,
    );

    expect(screen.getByText('Post-Quantum Security (PQC)')).toBeTruthy();
    expect(screen.getByText('Hybrid Post-Quantum TLS 1.3')).toBeTruthy();
    expect(screen.getByText('Post-Quantum Update Signatures')).toBeTruthy();
    expect(screen.getAllByText('Active')).toHaveLength(3);
    expect(screen.getByText('W3C Standard')).toBeTruthy();
  });
});
