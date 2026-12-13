import { ColorPalette, DarkPalette, LightPalette } from './tokens';

export type WebThemePreference =
  | 'system'
  | 'light'
  | 'dark'
  | 'midnight'
  | 'nord'
  | 'dracula'
  | 'forest'
  | 'sunset';

export type AccentColorId =
  | 'indigo'
  | 'blue'
  | 'emerald'
  | 'violet'
  | 'rose'
  | 'amber'
  | 'teal';

export interface ThemePresetMeta {
  id: WebThemePreference;
  label: string;
  previewBg: string;
  previewCard: string;
  isDark: boolean;
}

export const WEB_THEME_PRESETS: ThemePresetMeta[] = [
  {
    id: 'system',
    label: 'System',
    previewBg: '#94A3B8',
    previewCard: '#E2E8F0',
    isDark: false,
  },
  {
    id: 'light',
    label: 'Clean Light',
    previewBg: '#F8FAFC',
    previewCard: '#FFFFFF',
    isDark: false,
  },
  {
    id: 'sunset',
    label: 'Warm Light',
    previewBg: '#FFF7ED',
    previewCard: '#FFFFFF',
    isDark: false,
  },
  {
    id: 'dark',
    label: 'Obsidian Dark',
    previewBg: '#0B0F19',
    previewCard: '#111827',
    isDark: true,
  },
  {
    id: 'midnight',
    label: 'Midnight Blue',
    previewBg: '#0A101F',
    previewCard: '#131C31',
    isDark: true,
  },
  {
    id: 'nord',
    label: 'Nordic Slate',
    previewBg: '#2E3440',
    previewCard: '#3B4252',
    isDark: true,
  },
  {
    id: 'dracula',
    label: 'Dracula',
    previewBg: '#1E1F29',
    previewCard: '#282A36',
    isDark: true,
  },
  {
    id: 'forest',
    label: 'Forest Dark',
    previewBg: '#071712',
    previewCard: '#0F241D',
    isDark: true,
  },
];

export interface AccentPreset {
  id: AccentColorId;
  label: string;
  lightPrimary: string;
  lightSoft: string;
  darkPrimary: string;
  darkSoft: string;
  darkPrimaryText?: string;
}

export const WEB_ACCENT_PRESETS: AccentPreset[] = [
  {
    id: 'indigo',
    label: 'Indigo',
    lightPrimary: '#4F46E5',
    lightSoft: '#EEF2FF',
    darkPrimary: '#6366F1',
    darkSoft: '#1E1B4B',
  },
  {
    id: 'blue',
    label: 'Ocean',
    lightPrimary: '#0284C7',
    lightSoft: '#E0F2FE',
    darkPrimary: '#38BDF8',
    darkSoft: '#082F49',
    darkPrimaryText: '#0F172A',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    lightPrimary: '#059669',
    lightSoft: '#ECFDF5',
    darkPrimary: '#10B981',
    darkSoft: '#064E3B',
    darkPrimaryText: '#0F172A',
  },
  {
    id: 'violet',
    label: 'Violet',
    lightPrimary: '#7C3AED',
    lightSoft: '#F5F3FF',
    darkPrimary: '#A78BFA',
    darkSoft: '#2E1065',
    darkPrimaryText: '#0F172A',
  },
  {
    id: 'rose',
    label: 'Rose',
    lightPrimary: '#E11D48',
    lightSoft: '#FFF1F2',
    darkPrimary: '#FB7185',
    darkSoft: '#4C0519',
    darkPrimaryText: '#0F172A',
  },
  {
    id: 'amber',
    label: 'Amber',
    lightPrimary: '#D97706',
    lightSoft: '#FFFBEB',
    darkPrimary: '#F59E0B',
    darkSoft: '#451A03',
    darkPrimaryText: '#0F172A',
  },
  {
    id: 'teal',
    label: 'Teal',
    lightPrimary: '#0D9488',
    lightSoft: '#F0FDFA',
    darkPrimary: '#2DD4BF',
    darkSoft: '#042F2E',
    darkPrimaryText: '#0F172A',
  },
];

export const WEB_THEME_PALETTES: Partial<Record<WebThemePreference, ColorPalette>> = {
  sunset: {
    ...LightPalette,
    background: '#FFF7ED',
    surface: '#FFFFFF',
    surfaceElevated: '#FFEDD5',
    border: '#FED7AA',
    tabBarBackground: '#FFFBF5',
  },
  midnight: {
    ...DarkPalette,
    background: '#0A101F',
    surface: '#111A2E',
    surfaceElevated: '#1A2540',
    border: '#233152',
    tabBarBackground: '#0E1629',
  },
  nord: {
    ...DarkPalette,
    background: '#2E3440',
    surface: '#3B4252',
    surfaceElevated: '#434C5E',
    border: '#4C566A',
    textPrimary: '#ECEFF4',
    textSecondary: '#D8DEE9',
    textMuted: '#A5B1C2',
    tabBarBackground: '#2E3440',
  },
  dracula: {
    ...DarkPalette,
    background: '#1E1F29',
    surface: '#282A36',
    surfaceElevated: '#343746',
    border: '#44475A',
    textPrimary: '#F8F8F2',
    textSecondary: '#BD93F9',
    textMuted: '#6272A4',
    tabBarBackground: '#21222C',
  },
  forest: {
    ...DarkPalette,
    background: '#071712',
    surface: '#0D221B',
    surfaceElevated: '#153127',
    border: '#1F4437',
    tabBarBackground: '#0A1C16',
  },
};
