export type XmlRecord = Record<string, unknown>;

export function asRecord(val: unknown): XmlRecord | undefined {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    return val as XmlRecord;
  }
  return undefined;
}

export function asArray<T = unknown>(val: unknown): T[] {
  if (Array.isArray(val)) return val as T[];
  if (val === undefined || val === null) return [];
  return [val as T];
}

export function strAttr(node: XmlRecord | undefined, key: string): string | undefined {
  if (!node) return undefined;
  const val = node[`@_${key}`];
  return typeof val === 'string' ? val : typeof val === 'number' ? String(val) : undefined;
}

export function numAttr(node: XmlRecord | undefined, key: string): number | undefined {
  const s = strAttr(node, key);
  if (s === undefined) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

/**
 * Normalizes a fast-xml-parser AST parsed with `removeNSPrefix: false` by stripping
 * XML namespace prefixes on tags and attributes while preserving `r:id` as `rId`
 * (preventing collision with `id` on `<p:sldId id="256" r:id="rId2"/>`).
 */
export function normalizeXmlTree(val: unknown): unknown {
  if (Array.isArray(val)) {
    return val.map(normalizeXmlTree);
  }
  if (!val || typeof val !== 'object') {
    return val;
  }
  const src = val as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [rawKey, rawVal] of Object.entries(src)) {
    let key = rawKey;
    if (key.startsWith('@_')) {
      const attrName = key.slice(2);
      if (attrName === 'r:id') {
        key = '@_rId';
      } else {
        const colonIdx = attrName.indexOf(':');
        key = colonIdx >= 0 ? `@_${attrName.slice(colonIdx + 1)}` : key;
      }
    } else if (key !== '#text') {
      const colonIdx = key.indexOf(':');
      key = colonIdx >= 0 ? key.slice(colonIdx + 1) : key;
    }
    out[key] = normalizeXmlTree(rawVal);
  }
  return out;
}

/**
 * Resolves a relative OOXML target path (like `../media/image1.png` or `slides/slide1.xml`)
 * against the base directory of the `.rels` owner (like `ppt/slides` or `ppt`).
 */
export function resolveZipTarget(baseDir: string, target: string): string {
  const cleanTarget = target.replace(/\\/g, '/');
  if (cleanTarget.startsWith('/')) {
    return cleanTarget.replace(/^\/+/, '');
  }
  const baseParts = baseDir ? baseDir.split('/').filter(Boolean) : [];
  const targetParts = cleanTarget.split('/').filter(Boolean);
  const out = [...baseParts];
  for (const part of targetParts) {
    if (part === '.') continue;
    if (part === '..') {
      out.pop();
    } else {
      out.push(part);
    }
  }
  return out.join('/');
}

/**
 * Scans the direct children of `<p:spTree>` (or `<p:grpSp>`) in XML order so that
 * relative z-order across `sp`, `pic`, `graphicFrame`, and `grpSp` is preserved.
 */
export function extractShapeTreeChildOrder(xmlText: string, rootTag: 'spTree' | 'grpSp'): string[] {
  const openRe = new RegExp(`<(?:[a-zA-Z0-9_-]+:)?${rootTag}\\b[^>]*>`);
  const match = openRe.exec(xmlText);
  if (!match) return [];

  const startIdx = match.index + match[0].length;
  const tagRe = /<\/?(?:([a-zA-Z0-9_-]+):)?([a-zA-Z0-9_-]+)\b[^>]*?(\/?)>/g;
  tagRe.lastIndex = startIdx;

  const order: string[] = [];
  let depth = 1;
  let m: RegExpExecArray | null;

  while ((m = tagRe.exec(xmlText)) !== null) {
    const full = m[0];
    const tagName = m[2]!;
    const isClosing = full.startsWith('</');
    const isSelfClosing = m[3] === '/';

    if (depth === 1 && !isClosing) {
      if (tagName === 'sp' || tagName === 'pic' || tagName === 'graphicFrame' || tagName === 'grpSp') {
        order.push(tagName);
      }
    }

    if (isClosing) {
      depth -= 1;
      if (depth <= 0) break;
    } else if (!isSelfClosing) {
      depth += 1;
    }
  }

  return order;
}
