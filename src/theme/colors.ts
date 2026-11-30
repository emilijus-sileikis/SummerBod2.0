import type { ThemeMode } from '../types';

export interface ThemePalette {
  mode: ThemeMode;
  bg: string;
  bgElevated: string;
  bgCard: string;
  bgSubtle: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textDim: string;
  accent: string;
  accentFg: string;
  completedBg: string;
  danger: string;
  dangerBg: string;
  dangerBorder: string;
  overlay: string;
}

export const DARK_THEME: ThemePalette = {
  mode: 'dark',
  bg: '#08080A',
  bgElevated: '#0F0F13',
  bgCard: '#121217',
  bgSubtle: '#1B1B22',
  border: '#24242E',
  borderStrong: '#3B3B48',
  text: '#FAFAFA',
  textMuted: '#A1A1AA',
  textDim: '#6E6E78',
  accent: '#FFFFFF',
  accentFg: '#08080A',
  completedBg: 'rgba(255, 255, 255, 0.08)',
  danger: '#EF4444',
  dangerBg: 'rgba(239, 68, 68, 0.14)',
  dangerBorder: 'rgba(239, 68, 68, 0.35)',
  overlay: 'rgba(0, 0, 0, 0.78)',
};

export const LIGHT_THEME: ThemePalette = {
  mode: 'light',
  bg: '#F6F6F4',
  bgElevated: '#FFFFFF',
  bgCard: '#FFFFFF',
  bgSubtle: '#EFEFE9',
  border: '#E0E0DA',
  borderStrong: '#C2C2BA',
  text: '#09090B',
  textMuted: '#52525B',
  textDim: '#71717A',
  accent: '#09090B',
  accentFg: '#FFFFFF',
  completedBg: 'rgba(9, 9, 11, 0.06)',
  danger: '#DC2626',
  dangerBg: 'rgba(220, 38, 38, 0.1)',
  dangerBorder: 'rgba(220, 38, 38, 0.3)',
  overlay: 'rgba(0, 0, 0, 0.52)',
};

export function getTheme(mode: ThemeMode): ThemePalette {
  return mode === 'dark' ? DARK_THEME : LIGHT_THEME;
}
