import { Theme } from '@deckforge/doc-model';
import { asRecord, strAttr, numAttr, XmlRecord } from './xmlHelpers.js';

export type ThemeColorMap = Record<string, string>;

const DEFAULT_COLOR_MAP: ThemeColorMap = {
  dk1: '#0f172a',
  lt1: '#ffffff',
  dk2: '#1e293b',
  lt2: '#f8fafc',
  tx1: '#0f172a',
  bg1: '#ffffff',
  tx2: '#475569',
  bg2: '#f1f5f9',
  accent1: '#2563eb',
  accent2: '#64748b',
  accent3: '#38bdf8',
  accent4: '#10b981',
  accent5: '#f59e0b',
  accent6: '#ef4444'
};

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function applyLuminanceTransform(hex: string, lumMod?: number, lumOff?: number, tint?: number, shade?: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;

  let r = parseInt(clean.slice(0, 2), 16);
  let g = parseInt(clean.slice(2, 4), 16);
  let b = parseInt(clean.slice(4, 6), 16);

  if (tint !== undefined) {
    const f = tint / 100000;
    r = r * f + 255 * (1 - f);
    g = g * f + 255 * (1 - f);
    b = b * f + 255 * (1 - f);
  }
  if (shade !== undefined) {
    const f = shade / 100000;
    r = r * f;
    g = g * f;
    b = b * f;
  }
  if (lumMod !== undefined || lumOff !== undefined) {
    const mod = lumMod !== undefined ? lumMod / 100000 : 1;
    const off = lumOff !== undefined ? (lumOff / 100000) * 255 : 0;
    r = r * mod + off;
    g = g * mod + off;
    b = b * mod + off;
  }

  return (
    '#' +
    clampByte(r).toString(16).padStart(2, '0') +
    clampByte(g).toString(16).padStart(2, '0') +
    clampByte(b).toString(16).padStart(2, '0')
  );
}

function extractRawColorHex(colorNode: XmlRecord | undefined, colorMap: ThemeColorMap): string | undefined {
  if (!colorNode) return undefined;

  const srgb = asRecord(colorNode.srgbClr);
  if (srgb) {
    const val = strAttr(srgb, 'val');
    if (val && /^[0-9a-f]{6}$/i.test(val)) {
      const base = `#${val.toLowerCase()}`;
      return applyColorMods(base, srgb);
    }
  }

  const scheme = asRecord(colorNode.schemeClr);
  if (scheme) {
    const val = strAttr(scheme, 'val');
    const base = (val && colorMap[val]) || DEFAULT_COLOR_MAP[val ?? ''] || '#0f172a';
    return applyColorMods(base, scheme);
  }

  const sys = asRecord(colorNode.sysClr);
  if (sys) {
    const lastClr = strAttr(sys, 'lastClr');
    if (lastClr && /^[0-9a-f]{6}$/i.test(lastClr)) {
      return `#${lastClr.toLowerCase()}`;
    }
  }

  const prst = asRecord(colorNode.prstClr);
  if (prst) {
    const val = strAttr(prst, 'val');
    if (val === 'black') return '#000000';
    if (val === 'white') return '#ffffff';
  }

  return undefined;
}

function applyColorMods(baseHex: string, node: XmlRecord): string {
  const lumMod = numAttr(asRecord(node.lumMod), 'val');
  const lumOff = numAttr(asRecord(node.lumOff), 'val');
  const tint = numAttr(asRecord(node.tint), 'val');
  const shade = numAttr(asRecord(node.shade), 'val');
  if (lumMod !== undefined || lumOff !== undefined || tint !== undefined || shade !== undefined) {
    return applyLuminanceTransform(baseHex, lumMod, lumOff, tint, shade);
  }
  return baseHex;
}

/**
 * Resolves an OOXML `solidFill` node (or container holding `solidFill`) to a CSS color + opacity.
 */
export function resolveFillColor(
  container: XmlRecord | undefined,
  colorMap: ThemeColorMap
): { color: string; opacity: number } | null {
  if (!container) return null;
  if (container.noFill !== undefined) return null;

  const solidFill = asRecord(container.solidFill);
  if (!solidFill) return null;

  const hex = extractRawColorHex(solidFill, colorMap);
  if (!hex) return null;

  const colorChild =
    asRecord(solidFill.srgbClr) ??
    asRecord(solidFill.schemeClr) ??
    asRecord(solidFill.sysClr) ??
    asRecord(solidFill.prstClr);

  const alphaNode = asRecord(colorChild?.alpha);
  const alphaVal = numAttr(alphaNode, 'val');
  const opacity = alphaVal !== undefined ? Math.max(0, Math.min(1, alphaVal / 100000)) : 1;

  return { color: hex, opacity };
}

/**
 * Parses `ppt/theme/theme1.xml` into a Deckforge `Theme` and scheme color lookup map.
 */
export function parsePptxTheme(themeXml: XmlRecord | undefined): {
  theme: Theme;
  colorMap: ThemeColorMap;
} {
  const colorMap: ThemeColorMap = { ...DEFAULT_COLOR_MAP };
  const themeRoot = asRecord(themeXml?.theme);
  const themeName = strAttr(themeRoot, 'name') || 'Imported PowerPoint Theme';
  const themeElements = asRecord(themeRoot?.themeElements);

  const clrScheme = asRecord(themeElements?.clrScheme);
  if (clrScheme) {
    const keys = ['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'];
    for (const k of keys) {
      const node = asRecord(clrScheme[k]);
      const resolved = extractRawColorHex(node, colorMap);
      if (resolved) {
        colorMap[k] = resolved;
      }
    }
    colorMap.tx1 = colorMap.dk1!;
    colorMap.bg1 = colorMap.lt1!;
    colorMap.tx2 = colorMap.dk2!;
    colorMap.bg2 = colorMap.lt2!;
  }

  const fontScheme = asRecord(themeElements?.fontScheme);
  const majorLatin = asRecord(asRecord(fontScheme?.majorFont)?.latin);
  const minorLatin = asRecord(asRecord(fontScheme?.minorFont)?.latin);

  const headingFont = strAttr(majorLatin, 'typeface') || 'Inter';
  const bodyFont = strAttr(minorLatin, 'typeface') || 'Inter';

  const theme: Theme = {
    id: 'imported-' + themeName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    name: themeName,
    colors: {
      background: colorMap.bg1 ?? '#ffffff',
      text: colorMap.tx1 ?? '#0f172a',
      primary: colorMap.accent1 ?? '#2563eb',
      secondary: colorMap.accent2 ?? '#64748b',
      accent: colorMap.accent3 ?? '#38bdf8'
    },
    fonts: {
      heading: headingFont,
      body: bodyFont
    }
  };

  return { theme, colorMap };
}
