import * as vscode from 'vscode';

export type UiThemeMode = 'dark' | 'light';

export interface MonochromeTheme {
  mode: UiThemeMode;
  bg: string;
  surface: string;
  surfaceHover: string;
  surfaceActive: string;
  fg: string;
  fgMuted: string;
  fgInverse: string;
  border: string;
  borderStrong: string;
  neonGlow: string;
  neonSoft: string;
  inputBg: string;
}

const DARK_THEME: MonochromeTheme = {
  mode: 'dark',
  bg: '#09090B',
  surface: '#111114',
  surfaceHover: '#1A1A1F',
  surfaceActive: '#FFFFFF',
  fg: '#FAFAFA',
  fgMuted: '#8E8E98',
  fgInverse: '#09090B',
  border: 'rgba(255, 255, 255, 0.12)',
  borderStrong: 'rgba(255, 255, 255, 0.36)',
  neonGlow: '0 0 14px rgba(255, 255, 255, 0.24), 0 0 2px rgba(255, 255, 255, 0.55)',
  neonSoft: '0 0 10px rgba(255, 255, 255, 0.14)',
  inputBg: '#09090B',
};

const LIGHT_THEME: MonochromeTheme = {
  mode: 'light',
  bg: '#FFFFFF',
  surface: '#F4F4F5',
  surfaceHover: '#E9E9EE',
  surfaceActive: '#09090B',
  fg: '#09090B',
  fgMuted: '#71717A',
  fgInverse: '#FFFFFF',
  border: 'rgba(9, 9, 11, 0.12)',
  borderStrong: 'rgba(9, 9, 11, 0.38)',
  neonGlow: '0 2px 10px rgba(9, 9, 11, 0.14)',
  neonSoft: '0 1px 4px rgba(9, 9, 11, 0.08)',
  inputBg: '#FFFFFF',
};

export function resolveUiTheme(config: vscode.WorkspaceConfiguration): MonochromeTheme {
  const raw = config.get<string>('uiTheme', 'dark');
  return raw === 'light' ? LIGHT_THEME : DARK_THEME;
}
