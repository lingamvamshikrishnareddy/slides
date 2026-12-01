import JSZip from 'jszip';
import { XMLParser } from 'fast-xml-parser';
import {
  DeckSchema,
  ImageElement,
  ShapeElement,
  Slide,
  SlideElement,
  TableElement,
  TextElement,
  getFractionalIndexBetween
} from '@deckforge/doc-model';
import {
  ImportWarning,
  PptxImportOptions,
  PptxImportOptionsSchema,
  PptxImportResult
} from '../types.js';
import {
  XmlRecord,
  asArray,
  asRecord,
  extractShapeTreeChildOrder,
  normalizeXmlTree,
  numAttr,
  resolveZipTarget,
  strAttr
} from './xmlHelpers.js';
import { ThemeColorMap, parsePptxTheme, resolveFillColor } from './themeParser.js';

const EMU_PER_PT = 12700;

interface TransformBox {
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  flipX: boolean;
  flipY: boolean;
}

interface StageTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

function parseXml(xmlText: string): XmlRecord | undefined {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    removeNSPrefix: false,
    trimValues: false,
    parseTagValue: false
  });
  return asRecord(normalizeXmlTree(parser.parse(xmlText)));
}

function nextId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).substring(2, 9)}`;
}

function emuToPt(emu: number | undefined, fallback = 0): number {
  if (emu === undefined || !Number.isFinite(emu)) return fallback;
  return emu / EMU_PER_PT;
}

function parseTransform(
  xfrmNode: XmlRecord | undefined,
  stage: StageTransform
): TransformBox | null {
  if (!xfrmNode) return null;
  const off = asRecord(xfrmNode.off);
  const ext = asRecord(xfrmNode.ext);
  if (!off || !ext) return null;

  const rawX = emuToPt(numAttr(off, 'x'));
  const rawY = emuToPt(numAttr(off, 'y'));
  const rawW = Math.max(1, emuToPt(numAttr(ext, 'cx'), 100));
  const rawH = Math.max(1, emuToPt(numAttr(ext, 'cy'), 40));

  const rotRaw = numAttr(xfrmNode, 'rot') ?? 0;
  const rotation = ((rotRaw / 60000) % 360 + 360) % 360;
  const flipX = strAttr(xfrmNode, 'flipH') === '1';
  const flipY = strAttr(xfrmNode, 'flipV') === '1';

  return {
    x: Math.round((rawX * stage.scale + stage.offsetX) * 100) / 100,
    y: Math.round((rawY * stage.scale + stage.offsetY) * 100) / 100,
    w: Math.max(1, Math.round(rawW * stage.scale * 100) / 100),
    h: Math.max(1, Math.round(rawH * stage.scale * 100) / 100),
    rotation,
    flipX,
    flipY
  };
}

function mapPresetGeometry(
  prst: string | undefined,
  prstGeom: XmlRecord | undefined,
  w: number,
  h: number
): { shapeType: ShapeElement['shapeType']; cornerRadius: number } {
  if (!prst) return { shapeType: 'rect', cornerRadius: 0 };

  if (
    prst === 'roundRect' ||
    prst === 'round1Rect' ||
    prst === 'round2SameRect' ||
    prst === 'round2DiagRect' ||
    prst === 'snipRoundRect'
  ) {
    let adj = 16667;
    const gds = asArray<XmlRecord>(asRecord(prstGeom?.avLst)?.gd);
    const adjGd = gds.find((g) => strAttr(g, 'name') === 'adj') ?? gds[0];
    const fmla = strAttr(adjGd, 'fmla');
    if (fmla) {
      const m = /val\s+(\d+)/i.exec(fmla);
      if (m) adj = Number(m[1]);
    }
    const radius = Math.max(0, Math.round((Math.min(w, h) * adj) / 100000));
    return { shapeType: 'rect', cornerRadius: radius };
  }

  if (prst === 'ellipse' || prst === 'oval' || prst === 'donut') {
    return { shapeType: 'ellipse', cornerRadius: 0 };
  }
  if (prst === 'triangle' || prst === 'rtTriangle') {
    return { shapeType: 'triangle', cornerRadius: 0 };
  }
  if (prst.startsWith('star') || prst === 'irregularSeal1' || prst === 'irregularSeal2') {
    return { shapeType: 'star', cornerRadius: 0 };
  }
  if (
    prst.includes('Arrow') ||
    prst === 'chevron' ||
    prst === 'homePlate'
  ) {
    return { shapeType: 'arrow', cornerRadius: 0 };
  }
  if (prst === 'diamond' || prst === 'flowChartDecision') {
    return { shapeType: 'diamond', cornerRadius: 0 };
  }
  if (prst === 'hexagon' || prst === 'heptagon' || prst === 'octagon' || prst === 'pentagon') {
    return { shapeType: 'hexagon', cornerRadius: 0 };
  }
  if (prst.includes('Callout') || prst.includes('callout')) {
    return { shapeType: 'callout', cornerRadius: 8 };
  }

  return { shapeType: 'rect', cornerRadius: 0 };
}

interface ParsedTextBody {
  content: string;
  fontSize: number;
  fontFamily: string;
  color: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  align: TextElement['align'];
  verticalAlign: TextElement['verticalAlign'];
}

function parseAlign(algn: string | undefined): TextElement['align'] {
  switch (algn) {
    case 'ctr':
      return 'center';
    case 'r':
      return 'right';
    case 'just':
    case 'dist':
      return 'justify';
    default:
      return 'left';
  }
}

function parseVerticalAlign(anchor: string | undefined): TextElement['verticalAlign'] {
  switch (anchor) {
    case 'ctr':
      return 'middle';
    case 'b':
      return 'bottom';
    default:
      return 'top';
  }
}

function extractRunText(runNode: XmlRecord): string {
  const t = runNode.t;
  if (typeof t === 'string') return t;
  if (typeof t === 'number') return String(t);
  const rec = asRecord(t);
  if (rec && typeof rec['#text'] === 'string') return rec['#text'];
  return '';
}

function parseTextBody(
  txBody: XmlRecord | undefined,
  colorMap: ThemeColorMap,
  defaultFont: string,
  defaultColor: string,
  scale: number
): ParsedTextBody | null {
  if (!txBody) return null;

  const bodyPr = asRecord(txBody.bodyPr);
  const verticalAlign = parseVerticalAlign(strAttr(bodyPr, 'anchor'));

  const paragraphs = asArray<XmlRecord>(txBody.p);
  if (paragraphs.length === 0) return null;

  let align: TextElement['align'] = 'left';
  let fontSize = 18;
  let fontFamily = defaultFont;
  let color = defaultColor;
  let bold = false;
  let italic = false;
  let underline = false;
  let strikethrough = false;
  let capturedStyle = false;
  let autoNumCounter = 1;

  const lines: string[] = [];

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const p = paragraphs[pIdx]!;
    const pPr = asRecord(p.pPr);
    if (pIdx === 0 && pPr) {
      align = parseAlign(strAttr(pPr, 'algn'));
    }

    const runs = asArray<XmlRecord>(p.r);
    const fields = asArray<XmlRecord>(p.fld);
    const allRuns = [...runs, ...fields];

    let lineText = '';
    for (const r of allRuns) {
      const text = extractRunText(r);
      lineText += text;

      if (!capturedStyle) {
        const rPr = asRecord(r.rPr) ?? asRecord(pPr?.defRPr);
        if (rPr) {
          const sz = numAttr(rPr, 'sz');
          if (sz !== undefined && sz > 0) {
            fontSize = Math.max(8, Math.round((sz / 100) * scale));
          }
          const latin = asRecord(rPr.latin);
          const typeface = strAttr(latin, 'typeface');
          if (typeface && !typeface.startsWith('+')) {
            fontFamily = typeface;
          }
          bold = strAttr(rPr, 'b') === '1' || strAttr(rPr, 'b') === 'true';
          italic = strAttr(rPr, 'i') === '1' || strAttr(rPr, 'i') === 'true';
          const u = strAttr(rPr, 'u');
          underline = Boolean(u && u !== 'none');
          const strike = strAttr(rPr, 'strike');
          strikethrough = Boolean(strike && strike !== 'noStrike');

          const fill = resolveFillColor(rPr, colorMap);
          if (fill) {
            color = fill.color;
          }
          if (text.trim().length > 0) {
            capturedStyle = true;
          }
        }
      }
    }

    // Apply bullet/numbering prefix if present on non-empty paragraph
    if (pPr && lineText.length > 0) {
      if (pPr.buAutoNum !== undefined) {
        const startAt = numAttr(asRecord(pPr.buAutoNum), 'startAt') ?? autoNumCounter;
        if (autoNumCounter === 1 && startAt > 1) autoNumCounter = startAt;
        lineText = `${autoNumCounter}. ${lineText}`;
        autoNumCounter += 1;
      } else if (pPr.buChar !== undefined && pPr.buNone === undefined) {
        lineText = `• ${lineText}`;
      }
    }

    // Handle explicit <a:br/> inside paragraph
    const brCount = asArray(p.br).length;
    if (brCount > 0 && lineText.length === 0) {
      lines.push('');
    } else {
      lines.push(lineText);
    }
  }

  const content = lines.join('\n');
  return {
    content,
    fontSize,
    fontFamily,
    color,
    bold,
    italic,
    underline,
    strikethrough,
    align,
    verticalAlign
  };
}

function parseCustomPath(
  custGeom: XmlRecord,
  box: TransformBox,
  strokeColor: string,
  strokeWidth: number,
  opacity: number,
  name: string
): SlideElement | null {
  const pathNode = asArray<XmlRecord>(asRecord(custGeom.pathLst)?.path)[0];
  if (!pathNode) return null;

  const pathW = emuToPt(numAttr(pathNode, 'w'), box.w) || box.w;
  const pathH = emuToPt(numAttr(pathNode, 'h'), box.h) || box.h;
  const sx = box.w / Math.max(1, pathW);
  const sy = box.h / Math.max(1, pathH);

  const segments: string[] = [];
  for (const mv of asArray<XmlRecord>(pathNode.moveTo)) {
    const pt = asRecord(mv.pt);
    const x = emuToPt(numAttr(pt, 'x')) * sx;
    const y = emuToPt(numAttr(pt, 'y')) * sy;
    segments.push(`M ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  for (const ln of asArray<XmlRecord>(pathNode.lnTo)) {
    const pt = asRecord(ln.pt);
    const x = emuToPt(numAttr(pt, 'x')) * sx;
    const y = emuToPt(numAttr(pt, 'y')) * sy;
    segments.push(`L ${x.toFixed(1)} ${y.toFixed(1)}`);
  }

  if (segments.length < 2) return null;

  return {
    id: nextId('el'),
    type: 'path',
    name,
    x: box.x,
    y: box.y,
    w: box.w,
    h: box.h,
    rotation: box.rotation,
    flipX: box.flipX,
    flipY: box.flipY,
    opacity,
    locked: false,
    hidden: false,
    z: 'a0',
    d: segments.join(' '),
    stroke: strokeColor,
    strokeWidth: Math.max(1, strokeWidth),
    strokeLinecap: 'round',
    strokeLinejoin: 'round'
  };
}

async function parseRelationships(
  zip: JSZip,
  relsPath: string,
  baseDir: string
): Promise<Map<string, { target: string; type: string }>> {
  const map = new Map<string, { target: string; type: string }>();
  const file = zip.file(relsPath);
  if (!file) return map;

  const xmlText = await file.async('string');
  const parsed = parseXml(xmlText);
  const relsRoot = asRecord(parsed?.Relationships);
  for (const rel of asArray<XmlRecord>(relsRoot?.Relationship)) {
    const id = strAttr(rel, 'Id');
    const target = strAttr(rel, 'Target');
    const type = strAttr(rel, 'Type') ?? '';
    if (id && target) {
      const resolved = strAttr(rel, 'TargetMode') === 'External'
        ? target
        : resolveZipTarget(baseDir, target);
      map.set(id, { target: resolved, type });
    }
  }
  return map;
}

function mimeTypeFromPath(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() ?? '';
  switch (ext) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'gif':
      return 'image/gif';
    case 'svg':
      return 'image/svg+xml';
    case 'webp':
      return 'image/webp';
    default:
      return 'image/png';
  }
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Parses a standard ECMA-376 OOXML `.pptx` presentation into a validated Deckforge `Deck`.
 */
export async function importPptxToDeck(
  data: Uint8Array | ArrayBuffer,
  rawOptions: PptxImportOptions = {}
): Promise<PptxImportResult> {
  const opts = PptxImportOptionsSchema.parse(rawOptions);
  const zip = await JSZip.loadAsync(data);

  const presFile = zip.file('ppt/presentation.xml');
  if (!presFile) {
    throw new Error('Invalid .pptx file: missing ppt/presentation.xml');
  }

  const presXmlText = await presFile.async('string');
  const presParsed = parseXml(presXmlText);
  const presRoot = asRecord(presParsed?.presentation);
  if (!presRoot) {
    throw new Error('Invalid .pptx file: malformed ppt/presentation.xml');
  }

  const presRels = await parseRelationships(
    zip,
    'ppt/_rels/presentation.xml.rels',
    'ppt'
  );

  // Parse Theme
  let themeXml: XmlRecord | undefined;
  for (const rel of presRels.values()) {
    if (rel.type.endsWith('/theme')) {
      const f = zip.file(rel.target);
      if (f) {
        themeXml = parseXml(await f.async('string'));
        break;
      }
    }
  }
  if (!themeXml) {
    const fallbackTheme = zip.file('ppt/theme/theme1.xml');
    if (fallbackTheme) {
      themeXml = parseXml(await fallbackTheme.async('string'));
    }
  }
  const { theme, colorMap } = parsePptxTheme(themeXml);

  // Slide size & stage mapping
  const sldSz = asRecord(presRoot.sldSz);
  const srcW = emuToPt(numAttr(sldSz, 'cx'), opts.targetWidth);
  const srcH = emuToPt(numAttr(sldSz, 'cy'), opts.targetHeight);
  const scale = Math.min(opts.targetWidth / srcW, opts.targetHeight / srcH);
  const stage: StageTransform = {
    scale,
    offsetX: (opts.targetWidth - srcW * scale) / 2,
    offsetY: (opts.targetHeight - srcH * scale) / 2
  };

  // Slide ordering
  const slidePaths: string[] = [];
  const sldIdLst = asArray<XmlRecord>(asRecord(presRoot.sldIdLst)?.sldId);
  for (const sldId of sldIdLst) {
    const rId = strAttr(sldId, 'rId') ?? strAttr(sldId, 'id');
    if (rId && presRels.has(rId)) {
      slidePaths.push(presRels.get(rId)!.target);
    }
  }
  if (slidePaths.length === 0) {
    const matched = Object.keys(zip.files)
      .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
      .sort((a, b) => {
        const na = Number(/slide(\d+)/i.exec(a)?.[1] ?? 0);
        const nb = Number(/slide(\d+)/i.exec(b)?.[1] ?? 0);
        return na - nb;
      });
    slidePaths.push(...matched);
  }

  const warnings: ImportWarning[] = [];
  const slides: Record<string, Slide> = {};
  const slideOrder: string[] = [];

  for (let slideIndex = 0; slideIndex < slidePaths.length; slideIndex++) {
    const slidePath = slidePaths[slideIndex]!;
    const slideFile = zip.file(slidePath);
    if (!slideFile) {
      warnings.push({
        slideIndex,
        code: 'MISSING_SLIDE_TARGET',
        message: `Slide file "${slidePath}" was referenced in presentation.xml but missing from archive.`
      });
      continue;
    }

    const slideXmlText = await slideFile.async('string');
    const slideParsed = parseXml(slideXmlText);
    const sldRoot = asRecord(slideParsed?.sld);
    const cSld = asRecord(sldRoot?.cSld);
    const spTree = asRecord(cSld?.spTree);

    const slideFileName = slidePath.split('/').pop()!;
    const slideDir = slidePath.slice(0, slidePath.lastIndexOf('/'));
    const slideRels = await parseRelationships(
      zip,
      `${slideDir}/_rels/${slideFileName}.rels`,
      slideDir
    );

    // Slide background
    const bgNode = asRecord(cSld?.bg);
    const bgPr = asRecord(bgNode?.bgPr);
    const bgFill = resolveFillColor(bgPr, colorMap);
    const background = bgFill?.color ?? theme.colors.background;

    // Hidden flag
    const hidden = strAttr(sldRoot, 'show') === '0';

    // Speaker notes
    let notes = '';
    for (const rel of slideRels.values()) {
      if (rel.type.endsWith('/notesSlide')) {
        const notesFile = zip.file(rel.target);
        if (notesFile) {
          const notesParsed = parseXml(await notesFile.async('string'));
          const notesSpTree = asRecord(asRecord(asRecord(notesParsed?.notes)?.cSld)?.spTree);
          const noteShapes = asArray<XmlRecord>(notesSpTree?.sp);
          const noteChunks: string[] = [];
          for (const nSp of noteShapes) {
            const phType = strAttr(asRecord(asRecord(asRecord(nSp.nvSpPr)?.nvPr)?.ph), 'type');
            if (phType === 'sldNum' || phType === 'sldImg') continue;
            const parsedNotes = parseTextBody(
              asRecord(nSp.txBody),
              colorMap,
              theme.fonts.body,
              theme.colors.text,
              1
            );
            if (parsedNotes && parsedNotes.content.trim().length > 0) {
              noteChunks.push(parsedNotes.content);
            }
          }
          notes = noteChunks.join('\n').trim();
          break;
        }
      }
    }

    const elements: Record<string, SlideElement> = {};
    let lastZ: string | null = null;
    type DistributiveOmit<T, K extends keyof never> = T extends unknown ? Omit<T, K> : never;
    const pushElement = (el: DistributiveOmit<SlideElement, 'z'>) => {
      const z = getFractionalIndexBetween(lastZ, null);
      lastZ = z;
      elements[el.id] = { ...el, z } as SlideElement;
    };

    const processContainer = async (
      container: XmlRecord | undefined,
      containerXmlOrder: string[],
      localStage: StageTransform
    ): Promise<void> => {
      if (!container) return;
      const spList = asArray<XmlRecord>(container.sp);
      const picList = asArray<XmlRecord>(container.pic);
      const gfList = asArray<XmlRecord>(container.graphicFrame);
      const grpList = asArray<XmlRecord>(container.grpSp);

      let spIdx = 0;
      let picIdx = 0;
      let gfIdx = 0;
      let grpIdx = 0;

      const sequence =
        containerXmlOrder.length > 0
          ? containerXmlOrder
          : [
              ...spList.map(() => 'sp'),
              ...picList.map(() => 'pic'),
              ...gfList.map(() => 'graphicFrame'),
              ...grpList.map(() => 'grpSp')
            ];

      for (const kind of sequence) {
        if (kind === 'sp') {
          const sp = spList[spIdx++];
          if (!sp) continue;

          const nvSpPr = asRecord(sp.nvSpPr);
          const cNvPr = asRecord(nvSpPr?.cNvPr);
          const cNvSpPr = asRecord(nvSpPr?.cNvSpPr);
          const spPr = asRecord(sp.spPr);

          const box = parseTransform(asRecord(spPr?.xfrm), localStage);
          if (!box) continue;

          const name = strAttr(cNvPr, 'name') || 'Shape';
          const isTextBox = strAttr(cNvSpPr, 'txBox') === '1';

          const fill = resolveFillColor(spPr, colorMap);
          const ln = asRecord(spPr?.ln);
          const lnFill = resolveFillColor(ln, colorMap);
          const lnWidthPt = ln && ln.noFill === undefined ? emuToPt(numAttr(ln, 'w'), 1) * localStage.scale : 0;

          const custGeom = asRecord(spPr?.custGeom);
          const txBody = asRecord(sp.txBody);
          const parsedText = parseTextBody(
            txBody,
            colorMap,
            theme.fonts.body,
            theme.colors.text,
            localStage.scale
          );

          if (custGeom && !isTextBox) {
            const pathEl = parseCustomPath(
              custGeom,
              box,
              lnFill?.color ?? theme.colors.text,
              lnWidthPt || 2,
              lnFill?.opacity ?? 1,
              name
            );
            if (pathEl) {
              pushElement(pathEl);
              continue;
            }
          }

          const hasVisibleFill = fill !== null;
          const hasVisibleStroke = lnFill !== null && lnWidthPt > 0;
          const hasText = parsedText !== null && parsedText.content.trim().length > 0;

          if (isTextBox || (!hasVisibleFill && !hasVisibleStroke && hasText)) {
            if (parsedText) {
              pushElement({
                id: nextId('el'),
                type: 'text',
                name,
                x: box.x,
                y: box.y,
                w: box.w,
                h: box.h,
                rotation: box.rotation,
                flipX: box.flipX,
                flipY: box.flipY,
                opacity: fill?.opacity ?? 1,
                locked: false,
                hidden: false,
                content: parsedText.content,
                fontSize: parsedText.fontSize,
                fontFamily: parsedText.fontFamily,
                color: parsedText.color,
                bold: parsedText.bold,
                italic: parsedText.italic,
                underline: parsedText.underline,
                strikethrough: parsedText.strikethrough,
                align: parsedText.align,
                verticalAlign: parsedText.verticalAlign,
                backgroundColor: fill?.color
              } as Omit<TextElement, 'z'>);
            }
            continue;
          }

          const prstGeom = asRecord(spPr?.prstGeom);
          const prst = strAttr(prstGeom, 'prst');
          const { shapeType, cornerRadius } = mapPresetGeometry(prst, prstGeom, box.w, box.h);

          pushElement({
            id: nextId('el'),
            type: 'shape',
            name,
            x: box.x,
            y: box.y,
            w: box.w,
            h: box.h,
            rotation: box.rotation,
            flipX: box.flipX,
            flipY: box.flipY,
            opacity: fill?.opacity ?? 1,
            locked: false,
            hidden: false,
            shapeType,
            fill: fill?.color ?? 'transparent',
            stroke: lnFill?.color ?? 'transparent',
            strokeWidth: hasVisibleStroke ? Math.round(lnWidthPt * 10) / 10 : 0,
            cornerRadius
          } as Omit<ShapeElement, 'z'>);

          if (hasText && parsedText) {
            pushElement({
              id: nextId('el'),
              type: 'text',
              name: `${name} Text`,
              x: box.x,
              y: box.y,
              w: box.w,
              h: box.h,
              rotation: box.rotation,
              flipX: box.flipX,
              flipY: box.flipY,
              opacity: 1,
              locked: false,
              hidden: false,
              content: parsedText.content,
              fontSize: parsedText.fontSize,
              fontFamily: parsedText.fontFamily,
              color: parsedText.color,
              bold: parsedText.bold,
              italic: parsedText.italic,
              underline: parsedText.underline,
              strikethrough: parsedText.strikethrough,
              align: parsedText.align,
              verticalAlign: parsedText.verticalAlign
            } as Omit<TextElement, 'z'>);
          }
        } else if (kind === 'pic') {
          const pic = picList[picIdx++];
          if (!pic) continue;

          const nvPicPr = asRecord(pic.nvPicPr);
          const cNvPr = asRecord(nvPicPr?.cNvPr);
          const blipFill = asRecord(pic.blipFill);
          const blip = asRecord(blipFill?.blip);
          const spPr = asRecord(pic.spPr);

          const box = parseTransform(asRecord(spPr?.xfrm), localStage);
          if (!box) continue;

          const embedId = strAttr(blip, 'embed');
          const rel = embedId ? slideRels.get(embedId) : undefined;
          const mediaFile = rel ? zip.file(rel.target) : null;

          if (!mediaFile || !rel) {
            warnings.push({
              slideIndex,
              code: 'MISSING_MEDIA',
              message: `Image "${strAttr(cNvPr, 'name') ?? 'Picture'}" could not be resolved in slide relationships.`
            });
            continue;
          }

          const bytes = await mediaFile.async('uint8array');
          const mime = mimeTypeFromPath(rel.target);
          const src = `data:${mime};base64,${uint8ArrayToBase64(bytes)}`;

          pushElement({
            id: nextId('el'),
            type: 'image',
            name: strAttr(cNvPr, 'name') || 'Picture',
            src,
            x: box.x,
            y: box.y,
            w: box.w,
            h: box.h,
            rotation: box.rotation,
            flipX: box.flipX,
            flipY: box.flipY,
            opacity: 1,
            locked: false,
            hidden: false,
            fit: 'contain',
            borderRadius: 0,
            borderColor: 'transparent',
            borderWidth: 0,
            altText: strAttr(cNvPr, 'descr')
          } as Omit<ImageElement, 'z'>);
        } else if (kind === 'graphicFrame') {
          const gf = gfList[gfIdx++];
          if (!gf) continue;

          const nvGfPr = asRecord(gf.nvGraphicFramePr);
          const cNvPr = asRecord(nvGfPr?.cNvPr);
          const box = parseTransform(asRecord(gf.xfrm), localStage);
          const graphicData = asRecord(asRecord(gf.graphic)?.graphicData);
          const tbl = asRecord(graphicData?.tbl);

          if (!tbl || !box) {
            warnings.push({
              slideIndex,
              code: 'UNSUPPORTED_ELEMENT',
              message: `Graphic frame "${strAttr(cNvPr, 'name') ?? 'Object'}" (chart/SmartArt/diagram) is not natively editable yet.`
            });
            continue;
          }

          const tblPr = asRecord(tbl.tblPr);
          const headerRow = strAttr(tblPr, 'firstRow') !== '0';
          const striped = strAttr(tblPr, 'bandRow') === '1';

          const trList = asArray<XmlRecord>(tbl.tr);
          const dataRows: string[][] = [];
          let maxCols = 1;
          let headerBg = '#2563eb';
          let headerColor = '#ffffff';
          let borderColor = '#cbd5e1';

          for (let r = 0; r < trList.length; r++) {
            const tcList = asArray<XmlRecord>(trList[r]!.tc);
            maxCols = Math.max(maxCols, tcList.length);
            const rowText: string[] = [];

            for (let c = 0; c < tcList.length; c++) {
              const tc = tcList[c]!;
              const parsedCellText = parseTextBody(
                asRecord(tc.txBody),
                colorMap,
                theme.fonts.body,
                theme.colors.text,
                localStage.scale
              );
              rowText.push(parsedCellText?.content ?? '');

              if (r === 0 && c === 0) {
                const tcPr = asRecord(tc.tcPr);
                const cellBg = resolveFillColor(tcPr, colorMap);
                if (cellBg) headerBg = cellBg.color;
                if (parsedCellText?.color) headerColor = parsedCellText.color;

                const lnB = resolveFillColor(asRecord(tcPr?.lnB), colorMap);
                const lnL = resolveFillColor(asRecord(tcPr?.lnL), colorMap);
                if (lnB) borderColor = lnB.color;
                else if (lnL) borderColor = lnL.color;
              }
            }
            dataRows.push(rowText);
          }

          const normalizedData = dataRows.map((r) => {
            const padded = [...r];
            while (padded.length < maxCols) padded.push('');
            return padded;
          });

          pushElement({
            id: nextId('el'),
            type: 'table',
            name: strAttr(cNvPr, 'name') || 'Table',
            x: box.x,
            y: box.y,
            w: box.w,
            h: box.h,
            rotation: box.rotation,
            flipX: box.flipX,
            flipY: box.flipY,
            opacity: 1,
            locked: false,
            hidden: false,
            rows: Math.max(1, normalizedData.length),
            cols: maxCols,
            data: normalizedData.length > 0 ? normalizedData : [['']],
            headerRow,
            striped,
            borderColor,
            headerBg,
            headerColor
          } as Omit<TableElement, 'z'>);
        } else if (kind === 'grpSp') {
          const grp = grpList[grpIdx++];
          if (!grp) continue;

          const grpXfrm = asRecord(asRecord(grp.grpSpPr)?.xfrm);
          const off = asRecord(grpXfrm?.off);
          const ext = asRecord(grpXfrm?.ext);
          const chOff = asRecord(grpXfrm?.chOff);
          const chExt = asRecord(grpXfrm?.chExt);

          if (off && ext && chOff && chExt) {
            const gx = emuToPt(numAttr(off, 'x'));
            const gy = emuToPt(numAttr(off, 'y'));
            const gw = Math.max(1, emuToPt(numAttr(ext, 'cx'), 1));
            const gh = Math.max(1, emuToPt(numAttr(ext, 'cy'), 1));
            const cxOff = emuToPt(numAttr(chOff, 'x'));
            const cyOff = emuToPt(numAttr(chOff, 'y'));
            const cxExt = Math.max(1, emuToPt(numAttr(chExt, 'cx'), gw));
            const cyExt = Math.max(1, emuToPt(numAttr(chExt, 'cy'), gh));

            const childScale = localStage.scale * Math.min(gw / cxExt, gh / cyExt);
            const childStage: StageTransform = {
              scale: childScale,
              offsetX: localStage.offsetX + (gx - cxOff * (gw / cxExt)) * localStage.scale,
              offsetY: localStage.offsetY + (gy - cyOff * (gh / cyExt)) * localStage.scale
            };
            await processContainer(grp, [], childStage);
          } else {
            await processContainer(grp, [], localStage);
          }
        }
      }
    };

    const topOrder = extractShapeTreeChildOrder(slideXmlText, 'spTree');
    await processContainer(spTree, topOrder, stage);

    const slideId = nextId('slide');
    slides[slideId] = {
      id: slideId,
      name: `Slide ${slideOrder.length + 1}`,
      background,
      elements,
      notes,
      hidden,
      transition: 'none',
      transitionDuration: 0.5
    };
    slideOrder.push(slideId);
  }

  if (slideOrder.length === 0) {
    throw new Error('Invalid .pptx file: no slides could be parsed.');
  }

  const deckTitle = opts.titleOverride?.trim() || 'Imported Presentation';

  const deck = DeckSchema.parse({
    schemaVersion: 1,
    id: nextId('deck'),
    title: deckTitle,
    width: opts.targetWidth,
    height: opts.targetHeight,
    slideOrder,
    slides,
    theme
  });

  return { deck, warnings };
}
