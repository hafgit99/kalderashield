import { createContext, useContext, useState, useEffect, useCallback, type FC, type ReactNode } from 'react';

export type ThemeMode = 'dark' | 'light';
export type ThemePalette = 'emerald' | 'blue' | 'purple' | 'orange' | 'red';
export type UiScale = 90 | 100 | 110 | 125;

const THEME_MODE_KEY = 'KalderaShield-theme-mode';
const THEME_PALETTE_KEY = 'KalderaShield-theme-palette';
const UI_SCALE_KEY = 'KalderaShield-ui-scale';
const DESKTOP_SCALE_MIN_WIDTH = 1024;

const VALID_MODES: readonly ThemeMode[] = ['dark', 'light'];
const VALID_PALETTES: readonly ThemePalette[] = ['emerald', 'blue', 'purple', 'orange', 'red'];
export const VALID_UI_SCALES: readonly UiScale[] = [90, 100, 110, 125];

interface ThemeContextType {
  themeMode: ThemeMode;
  themePalette: ThemePalette;
  uiScale: UiScale;
  setThemeMode: (mode: ThemeMode) => void;
  setThemePalette: (palette: ThemePalette) => void;
  setUiScale: (scale: UiScale) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function readStoredMode(): ThemeMode {
  const saved = localStorage.getItem(THEME_MODE_KEY);
  return VALID_MODES.includes(saved as ThemeMode) ? (saved as ThemeMode) : 'dark';
}

function readStoredPalette(): ThemePalette {
  const saved = localStorage.getItem(THEME_PALETTE_KEY);
  return VALID_PALETTES.includes(saved as ThemePalette) ? (saved as ThemePalette) : 'orange';
}

function readStoredUiScale(): UiScale {
  const saved = Number(localStorage.getItem(UI_SCALE_KEY));
  return VALID_UI_SCALES.includes(saved as UiScale) ? (saved as UiScale) : 100;
}

export const ThemeProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(readStoredMode);
  const [themePalette, setThemePaletteState] = useState<ThemePalette>(readStoredPalette);
  const [uiScale, setUiScaleState] = useState<UiScale>(readStoredUiScale);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    localStorage.setItem(THEME_MODE_KEY, mode);
  }, []);

  const setThemePalette = useCallback((palette: ThemePalette) => {
    setThemePaletteState(palette);
    localStorage.setItem(THEME_PALETTE_KEY, palette);
  }, []);

  const setUiScale = useCallback((scale: UiScale) => {
    if (!VALID_UI_SCALES.includes(scale)) return;
    setUiScaleState(scale);
    localStorage.setItem(UI_SCALE_KEY, String(scale));
  }, []);

  useEffect(() => {
    const root = document.documentElement;

    // Remove existing mode and palette classes
    root.classList.remove('light', 'dark');
    root.classList.remove('palette-emerald', 'palette-blue', 'palette-purple', 'palette-orange', 'palette-red');

    root.classList.add(themeMode);
    root.classList.add(`palette-${themePalette}`);
    root.setAttribute('data-ui-scale', String(uiScale));
  }, [themeMode, themePalette, uiScale]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || window.innerWidth < DESKTOP_SCALE_MIN_WIDTH) return;
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;

      const isZoomIn = event.key === '+' || event.key === '=' || event.code === 'NumpadAdd';
      const isZoomOut = event.key === '-' || event.key === '_' || event.code === 'NumpadSubtract';
      const isReset = event.key === '0' || event.code === 'Numpad0';

      if (!isZoomIn && !isZoomOut && !isReset) return;

      event.preventDefault();

      if (isReset) {
        setUiScale(100);
        return;
      }

      const currentIndex = VALID_UI_SCALES.indexOf(uiScale);
      const nextIndex = isZoomIn
        ? Math.min(VALID_UI_SCALES.length - 1, currentIndex + 1)
        : Math.max(0, currentIndex - 1);
      const nextScale = VALID_UI_SCALES[nextIndex];
      if (nextScale !== undefined) {
        setUiScale(nextScale);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [uiScale, setUiScale]);

  return (
    <ThemeContext.Provider
      value={{ themeMode, themePalette, uiScale, setThemeMode, setThemePalette, setUiScale }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

const defaultThemeContext: ThemeContextType = {
  themeMode: 'dark',
  themePalette: 'orange',
  uiScale: 100,
  setThemeMode: () => {},
  setThemePalette: () => {},
  setUiScale: () => {},
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  return context ?? defaultThemeContext;
};