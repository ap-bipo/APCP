import * as vscode from 'vscode';

export type AccentThemeId = 'cyan' | 'purple' | 'emerald' | 'amber' | 'rose' | 'custom';

export interface AccentPreset {
  id: Exclude<AccentThemeId, 'custom'>;
  labelEn: string;
  labelVi: string;
  hex: string;
  secondaryHex: string;
}

export interface ResolvedAccentTheme {
  id: AccentThemeId;
  labelEn: string;
  labelVi: string;
  hex: string;
  secondaryHex: string;
  rgb: string;
  ansiRgb: string;
  foreground: string;
}

export const ACCENT_PRESETS: readonly AccentPreset[] = [
  {
    id: 'cyan',
    labelEn: 'Cyan Neon',
    labelVi: 'Cyan Neon',
    hex: '#00E5FF',
    secondaryHex: '#8B5CF6',
  },
  {
    id: 'purple',
    labelEn: 'Cyber Purple',
    labelVi: 'Tím Cyber',
    hex: '#A855F7',
    secondaryHex: '#EC4899',
  },
  {
    id: 'emerald',
    labelEn: 'Matrix Green',
    labelVi: 'Xanh Matrix',
    hex: '#10B981',
    secondaryHex: '#06B6D4',
  },
  {
    id: 'amber',
    labelEn: 'Amber Gold',
    labelVi: 'Vàng Hổ Phách',
    hex: '#F59E0B',
    secondaryHex: '#F97316',
  },
  {
    id: 'rose',
    labelEn: 'Crimson Rose',
    labelVi: 'Đỏ Crimson',
    hex: '#F43F5E',
    secondaryHex: '#A855F7',
  },
];

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export function normalizeHexColor(input: string | undefined, fallback = '#00E5FF'): string {
  const trimmed = (input ?? '').trim();
  if (HEX_COLOR_RE.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return fallback.toUpperCase();
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = normalizeHexColor(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

function rgbTupleToHex(r: number, g: number, b: number): string {
  const clamp = (n: number): string =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

function computeForeground(r: number, g: number, b: number): string {
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  return luminance > 155 ? '#081018' : '#FFFFFF';
}

function deriveSecondaryHex(r: number, g: number, b: number): string {
  // Blend with a complementary cool violet/cyan tint for balanced gradients
  const isCoolViolet = b > r && b > 170 && r > 110;
  const target: [number, number, number] = isCoolViolet ? [34, 211, 238] : [139, 92, 246];
  return rgbTupleToHex(
    r * 0.68 + target[0] * 0.32,
    g * 0.68 + target[1] * 0.32,
    b * 0.68 + target[2] * 0.32
  );
}

export function resolveAccentTheme(
  config: vscode.WorkspaceConfiguration
): ResolvedAccentTheme {
  const rawTheme = config.get<string>('accentTheme', 'cyan');
  const preset = ACCENT_PRESETS.find((p) => p.id === rawTheme);

  if (preset) {
    const [r, g, b] = hexToRgbTuple(preset.hex);
    return {
      id: preset.id,
      labelEn: preset.labelEn,
      labelVi: preset.labelVi,
      hex: preset.hex,
      secondaryHex: preset.secondaryHex,
      rgb: `${r}, ${g}, ${b}`,
      ansiRgb: `${r};${g};${b}`,
      foreground: computeForeground(r, g, b),
    };
  }

  if (rawTheme === 'custom') {
    const hex = normalizeHexColor(config.get<string>('customAccentColor', '#00E5FF'));
    const [r, g, b] = hexToRgbTuple(hex);
    return {
      id: 'custom',
      labelEn: 'Custom',
      labelVi: 'Tùy chỉnh',
      hex,
      secondaryHex: deriveSecondaryHex(r, g, b),
      rgb: `${r}, ${g}, ${b}`,
      ansiRgb: `${r};${g};${b}`,
      foreground: computeForeground(r, g, b),
    };
  }

  const fallback = ACCENT_PRESETS[0];
  const [r, g, b] = hexToRgbTuple(fallback.hex);
  return {
    id: fallback.id,
    labelEn: fallback.labelEn,
    labelVi: fallback.labelVi,
    hex: fallback.hex,
    secondaryHex: fallback.secondaryHex,
    rgb: `${r}, ${g}, ${b}`,
    ansiRgb: `${r};${g};${b}`,
    foreground: computeForeground(r, g, b),
  };
}
