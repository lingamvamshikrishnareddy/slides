export interface NormalizedColor {
  /** 6-digit uppercase hex without leading '#', e.g. '2563EB' */
  hex: string;
  /** OOXML transparency percentage 0 (opaque) to 100 (fully transparent) */
  transparency: number;
}

const NAMED_COLORS: Record<string, string> = {
  black: '000000',
  white: 'FFFFFF',
  red: 'FF0000',
  green: '008000',
  blue: '0000FF',
  yellow: 'FFFF00',
  cyan: '00FFFF',
  magenta: 'FF00FF',
  gray: '808080',
  grey: '808080',
  silver: 'C0C0C0',
  navy: '000080',
  teal: '008080',
  orange: 'FFA500',
  purple: '800080',
  pink: 'FFC0CB',
  slate: '64748B'
};

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function toHexByte(n: number): string {
  return clampByte(n).toString(16).padStart(2, '0').toUpperCase();
}

/**
 * Normalizes any CSS color (#rgb, #rrggbb, #rrggbbaa, rgb(), rgba(), named)
 * into a 6-digit uppercase OOXML hex string + transparency (0-100).
 * Returns null for 'transparent' or 'none'.
 */
export function normalizeHexColor(
  raw: string | undefined | null,
  fallbackHex?: string
): NormalizedColor | null {
  if (!raw) {
    return fallbackHex ? { hex: fallbackHex.replace(/^#/, '').toUpperCase(), transparency: 0 } : null;
  }

  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || trimmed === 'transparent' || trimmed === 'none') {
    return null;
  }

  if (NAMED_COLORS[trimmed]) {
    return { hex: NAMED_COLORS[trimmed]!, transparency: 0 };
  }

  // #rgb
  const shortHex = /^#([0-9a-f]{3})$/i.exec(trimmed);
  if (shortHex) {
    const [r, g, b] = shortHex[1]!.split('');
    return {
      hex: `${r}${r}${g}${g}${b}${b}`.toUpperCase(),
      transparency: 0
    };
  }

  // #rrggbb
  const fullHex = /^#?([0-9a-f]{6})$/i.exec(trimmed);
  if (fullHex) {
    return {
      hex: fullHex[1]!.toUpperCase(),
      transparency: 0
    };
  }

  // #rrggbbaa
  const alphaHex = /^#?([0-9a-f]{6})([0-9a-f]{2})$/i.exec(trimmed);
  if (alphaHex) {
    const alpha = parseInt(alphaHex[2]!, 16) / 255;
    if (alpha <= 0) return null;
    return {
      hex: alphaHex[1]!.toUpperCase(),
      transparency: Math.round((1 - Math.min(1, alpha)) * 100)
    };
  }

  // rgb(...) or rgba(...)
  const rgbMatch = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(
    trimmed
  );
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    const a = rgbMatch[4] !== undefined ? Number(rgbMatch[4]) : 1;
    if (a <= 0) return null;
    return {
      hex: `${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`,
      transparency: Math.round((1 - Math.max(0, Math.min(1, a))) * 100)
    };
  }

  return fallbackHex ? { hex: fallbackHex.replace(/^#/, '').toUpperCase(), transparency: 0 } : null;
}

/**
 * Combines a color's intrinsic transparency (0-100) with an element opacity (0-1).
 */
export function combineTransparency(colorTransparency: number, elementOpacity: number): number {
  const colorAlpha = 1 - Math.max(0, Math.min(100, colorTransparency)) / 100;
  const elAlpha = Math.max(0, Math.min(1, elementOpacity));
  return Math.round((1 - colorAlpha * elAlpha) * 100);
}
