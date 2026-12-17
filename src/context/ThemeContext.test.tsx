/**
 * @vitest-environment jsdom
 */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ThemeProvider, useTheme } from './ThemeContext';

function ThemeProbe() {
  const { themeMode, themePalette, uiScale, setThemeMode, setThemePalette, setUiScale } = useTheme();

  return (
    <div>
      <span data-testid="mode">{themeMode}</span>
      <span data-testid="palette">{themePalette}</span>
      <span data-testid="scale">{uiScale}</span>
      <button type="button" onClick={() => setThemeMode('light')}>
        Light
      </button>
      <button type="button" onClick={() => setThemePalette('blue')}>
        Blue
      </button>
      <button type="button" onClick={() => setUiScale(125)}>
        Scale125
      </button>
    </div>
  );
}

const originalInnerWidth = window.innerWidth;

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: width,
  });
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.className = '';
  document.documentElement.removeAttribute('data-ui-scale');
  setViewportWidth(originalInnerWidth);
});

describe('ThemeProvider', () => {
  it('defaults to dark mode with caldera forge (orange) palette and 100% scale', () => {
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    expect(screen.getByTestId('mode').textContent).toBe('dark');
    expect(screen.getByTestId('palette').textContent).toBe('orange');
    expect(screen.getByTestId('scale').textContent).toBe('100');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.classList.contains('palette-orange')).toBe(true);
    expect(document.documentElement.getAttribute('data-ui-scale')).toBe('100');
  });

  it('honors the setThemeMode parameter and persists it', () => {
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByText('Light'));

    expect(screen.getByTestId('mode').textContent).toBe('light');
    expect(document.documentElement.classList.contains('light')).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(window.localStorage.getItem('KalderaShield-theme-mode')).toBe('light');
  });

  it('updates and persists the palette', () => {
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByText('Blue'));

    expect(screen.getByTestId('palette').textContent).toBe('blue');
    expect(document.documentElement.classList.contains('palette-blue')).toBe(true);
    expect(window.localStorage.getItem('KalderaShield-theme-palette')).toBe('blue');
  });

  it('updates, restores, and validates persisted UI scale', () => {
    window.localStorage.setItem('KalderaShield-ui-scale', '999');

    const { unmount } = render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    expect(screen.getByTestId('scale').textContent).toBe('100');

    fireEvent.click(screen.getByText('Scale125'));
    expect(screen.getByTestId('scale').textContent).toBe('125');
    expect(document.documentElement.getAttribute('data-ui-scale')).toBe('125');
    expect(window.localStorage.getItem('KalderaShield-ui-scale')).toBe('125');

    unmount();

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    expect(screen.getByTestId('scale').textContent).toBe('125');
    expect(document.documentElement.getAttribute('data-ui-scale')).toBe('125');
  });

  it('supports Ctrl + / - / 0 desktop scaling shortcuts and ignores them on mobile viewports', () => {
    setViewportWidth(1440);

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    fireEvent.keyDown(window, { key: '=', ctrlKey: true });
    expect(screen.getByTestId('scale').textContent).toBe('110');

    fireEvent.keyDown(window, { key: '+', ctrlKey: true });
    expect(screen.getByTestId('scale').textContent).toBe('125');

    // Clamps at upper bound 125
    fireEvent.keyDown(window, { key: '+', ctrlKey: true });
    expect(screen.getByTestId('scale').textContent).toBe('125');

    fireEvent.keyDown(window, { key: '0', ctrlKey: true });
    expect(screen.getByTestId('scale').textContent).toBe('100');

    fireEvent.keyDown(window, { key: '-', ctrlKey: true });
    expect(screen.getByTestId('scale').textContent).toBe('90');

    // Mobile viewport (< 1024px) must ignore scaling shortcuts
    setViewportWidth(390);
    fireEvent.keyDown(window, { key: '+', ctrlKey: true });
    expect(screen.getByTestId('scale').textContent).toBe('90');
  });

  it('restores persisted mode and palette on mount', () => {
    window.localStorage.setItem('KalderaShield-theme-mode', 'light');
    window.localStorage.setItem('KalderaShield-theme-palette', 'red');

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    expect(screen.getByTestId('mode').textContent).toBe('light');
    expect(screen.getByTestId('palette').textContent).toBe('red');
  });
});