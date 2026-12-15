/**
 * @vitest-environment jsdom
 */

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { VaultItem } from '../types';
import DashboardLiveAuthenticator from './DashboardLiveAuthenticator';

const totpItem: VaultItem = {
  id: 'totp-1',
  title: 'GitHub',
  username: 'dev@kalderashield.local',
  password: 'secret',
  url: 'github.com',
  totpSecret: 'JBSWY3DPEHPK3PXP',
  createdAt: '2026-06-10T12:00:00.000Z',
  updatedAt: '2026-06-11T12:00:00.000Z',
  category: 'login',
};

const noTotpItem: VaultItem = {
  id: 'plain-1',
  title: 'Plain Login',
  username: 'user@example.com',
  password: 'secret',
  url: 'example.com',
  createdAt: '2026-06-10T12:00:00.000Z',
  updatedAt: '2026-06-11T12:00:00.000Z',
  category: 'login',
};

afterEach(() => {
  cleanup();
});

describe('DashboardLiveAuthenticator', () => {
  it('renders nothing when no active items have TOTP secrets', () => {
    const { container } = render(
      <DashboardLiveAuthenticator
        items={[noTotpItem]}
        totpCountdown={22}
        copiedField={null}
        onSelect={vi.fn()}
        onCopyText={vi.fn()}
      />,
    );

    expect(container.firstChild).toBeNull();
  });

  it('renders live TOTP cards, copies raw 6-digit code, and opens item on click', async () => {
    const onSelect = vi.fn();
    const onCopyText = vi.fn();

    render(
      <DashboardLiveAuthenticator
        items={[totpItem, noTotpItem]}
        totpCountdown={18}
        copiedField={null}
        onSelect={onSelect}
        onCopyText={onCopyText}
      />,
    );

    expect(screen.getByTestId('dashboard-live-authenticator')).toBeTruthy();
    expect(screen.getByText('GitHub')).toBeTruthy();

    await waitFor(() => {
      const codeText = screen.getByTestId('dashboard-totp-code-totp-1').textContent || '';
      expect(codeText).toMatch(/^\d{3} \d{3}$/);
    });

    fireEvent.click(screen.getByTestId('dashboard-totp-copy-totp-1'));
    expect(onCopyText).toHaveBeenCalledWith(expect.stringMatching(/^\d{6}$/), 'dashboard-totp-totp-1');

    fireEvent.click(screen.getByText('GitHub'));
    expect(onSelect).toHaveBeenCalledWith(totpItem);
  });
});
