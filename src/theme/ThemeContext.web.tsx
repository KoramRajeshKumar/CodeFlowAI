import React, { createContext, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { ColorPalette, DarkPalette, LightPalette } from './tokens';
import {
  AccentColorId,
  WEB_ACCENT_PRESETS,
  WEB_THEME_PALETTES,
  WEB_THEME_PRESETS,
  WebThemePreference,
} from './webPresets';

export type ThemePreference = WebThemePreference;

const PREF_KEY = 'codeflow_web_theme_pref';
const ACCENT_KEY = 'codeflow_web_accent_id';

function readInitialPreference(): ThemePreference {
  if (typeof localStorage === 'undefined') return 'system';
  const saved = localStorage.getItem(PREF_KEY) as ThemePreference | null;
  if (saved && WEB_THEME_PRESETS.some((p) => p.id === saved)) return saved;
  return 'system';
}

function readInitialAccent(): AccentColorId {
  if (typeof localStorage === 'undefined') return 'indigo';
  const saved = localStorage.getItem(ACCENT_KEY) as AccentColorId | null;
  if (saved && WEB_ACCENT_PRESETS.some((a) => a.id === saved)) return saved;
  return 'indigo';
}

interface ThemeContextValue {
  preference: ThemePreference;
  setPreference: (pref: ThemePreference) => void;
  accentId: AccentColorId;
  setAccentId: (id: AccentColorId) => void;
  isDark: boolean;
  colors: ColorPalette;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>(
    readInitialPreference
  );
  const [accentId, setAccentIdState] = useState<AccentColorId>(
    readInitialAccent
  );

  const setPreference = (pref: ThemePreference) => {
    setPreferenceState(pref);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PREF_KEY, pref);
    }
  };

  const setAccentId = (id: AccentColorId) => {
    setAccentIdState(id);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ACCENT_KEY, id);
    }
  };

  const isDark =
    preference === 'system'
      ? systemScheme === 'dark'
      : Boolean(WEB_THEME_PRESETS.find((p) => p.id === preference)?.isDark);

  const value = useMemo<ThemeContextValue>(() => {
    const base =
      WEB_THEME_PALETTES[preference] ?? (isDark ? DarkPalette : LightPalette);
    const accent =
      WEB_ACCENT_PRESETS.find((a) => a.id === accentId) ??
      WEB_ACCENT_PRESETS[0];

    const colors: ColorPalette = {
      ...base,
      primary: isDark ? accent.darkPrimary : accent.lightPrimary,
      primarySoft: isDark ? accent.darkSoft : accent.lightSoft,
      primaryText:
        isDark && accent.darkPrimaryText ? accent.darkPrimaryText : '#FFFFFF',
    };

    return {
      preference,
      setPreference,
      accentId,
      setAccentId,
      isDark,
      colors,
    };
  }, [preference, accentId, isDark]);

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
