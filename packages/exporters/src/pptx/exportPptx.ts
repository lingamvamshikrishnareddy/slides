import PptxGenJS from 'pptxgenjs';
import {
  Deck,
  DeckSchema,
  ImageElement,
  PathElement,
  ShapeElement,
  SlideElement,
  TableElement,
  TextElement
} from '@deckforge/doc-model';
import {
  ExportWarning,
  PptxExportOptions,
  PptxExportOptionsSchema,
  PptxExportResult
} from '../types.js';
import { combineTransparency, normalizeHexColor } from '../utils/color.js';
import { ResolvedImage, resolveImageForExport } from '../utils/image.js';
import { sanitizeXmlText } from '../utils/xml.js';

const PT_PER_INCH = 72;

type PptxConstructor = new () => PptxGenJS;

function createPptxInstance(): PptxGenJS {
  const mod = PptxGenJS as unknown as PptxConstructor | { default: PptxConstructor };
  const Ctor = typeof mod === 'function' ? mod : mod.default;
  return new Ctor();
}

function ptToIn(pt: number): number {
  return pt / PT_PER_INCH;
}

function normalizeRotation(deg: number): number {
  const mod = ((deg % 360) + 360) % 360;
  return Number.isFinite(mod) ? mod : 0;
}

function mapShapeType(
  shapeType: ShapeElement['shapeType'],
  cornerRadius: number
): PptxGenJS.SHAPE_NAME {
  switch (shapeType) {
    case 'rect':
      return cornerRadius > 0 ? 'roundRect' : 'rect';
    case 'ellipse':
      return 'ellipse';
    case 'triangle':
      return 'triangle';
    case 'star':
      return 'star5';
    case 'arrow':
      return 'rightArrow';
    case 'diamond':
      return 'diamond';
    case 'hexagon':
      return 'hexagon';
    case 'callout':
      return 'wedgeRoundRectCallout';
    default:
      return 'rect';
  }
}

/**
 * Parses Deckforge plain text lines (supporting bullet prefixes `• `, `- `, `* ` and
 * numbered prefixes `1. `, `2) `) into PptxGenJS paragraph TextProps items.
 */
function buildTextParagraphs(content: string): PptxGenJS.TextProps[] {
  const clean = sanitizeXmlText(content);
  if (!clean) {
    return [{ text: '', options: {} }];
  }

  const lines = clean.split(/\r?\n/);
  return lines.map((line, index) => {
    const isLast = index === lines.length - 1;
    const bulletMatch = /^(?:•|-|\*)\s+(.*)$/.exec(line);
    if (bulletMatch) {
      return {
        text: bulletMatch[1]!,
        options: {
          bullet: true,
          breakLine: !isLast
        }
      };
    }

    const numMatch = /^(\d+)[.)]\s+(.*)$/.exec(line);
    if (numMatch) {
      return {
        text: numMatch[2]!,
        options: {
          bullet: { type: 'number', numberStartAt: 1 },
          breakLine: !isLast
        }
      };
    }

    return {
      text: line,
      options: {
        breakLine: !isLast
      }
    };
  });
}

/**
 * Converts SVG path commands (M, L, Z) in point coordinates relative to the path bounding box
 * into PptxGenJS `custGeom` points in inches.
 */
function parseSvgPathToCustomPoints(
  d: string
): NonNullable<PptxGenJS.ShapeProps['points']> {
  const tokens = d.match(/[MLCQZmlcqz]|[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?/g);
  if (!tokens || tokens.length === 0) return [];

  const points: NonNullable<PptxGenJS.ShapeProps['points']> = [];
  let i = 0;
  let cmd = 'M';

  const nextNum = (): number | null => {
    if (i >= tokens.length) return null;
    const val = Number(tokens[i]);
    if (Number.isNaN(val)) return null;
    i += 1;
    return val;
  };

  while (i < tokens.length) {
    const tok = tokens[i]!;
    if (/^[MLCQZmlcqz]$/.test(tok)) {
      cmd = tok;
      i += 1;
      if (cmd === 'Z' || cmd === 'z') {
        points.push({ close: true });
      }
      continue;
    }

    if (cmd === 'M' || cmd === 'L') {
      const x = nextNum();
      const y = nextNum();
      if (x === null || y === null) break;
      points.push({
        x: ptToIn(Math.max(0, x)),
        y: ptToIn(Math.max(0, y)),
        moveTo: cmd === 'M'
      });
      if (cmd === 'M') cmd = 'L';
    } else if (cmd === 'Q') {
      const x1 = nextNum();
      const y1 = nextNum();
      const x = nextNum();
      const y = nextNum();
      if (x1 === null || y1 === null || x === null || y === null) break;
      points.push({
        x: ptToIn(Math.max(0, x)),
        y: ptToIn(Math.max(0, y)),
        curve: {
          type: 'quadratic',
          x1: ptToIn(Math.max(0, x1)),
          y1: ptToIn(Math.max(0, y1))
        }
      });
    } else if (cmd === 'C') {
      const x1 = nextNum();
      const y1 = nextNum();
      const x2 = nextNum();
      const y2 = nextNum();
      const x = nextNum();
      const y = nextNum();
      if (x1 === null || y1 === null || x2 === null || y2 === null || x === null || y === null) {
        break;
      }
      points.push({
        x: ptToIn(Math.max(0, x)),
        y: ptToIn(Math.max(0, y)),
        curve: {
          type: 'cubic',
          x1: ptToIn(Math.max(0, x1)),
          y1: ptToIn(Math.max(0, y1)),
          x2: ptToIn(Math.max(0, x2)),
          y2: ptToIn(Math.max(0, y2))
        }
      });
    } else {
      i += 1;
    }
  }

  return points;
}

function addTextElement(
  pptSlide: PptxGenJS.Slide,
  el: TextElement,
  defaultFont: string
): void {
  const x = ptToIn(el.x);
  const y = ptToIn(el.y);
  const w = Math.max(0.05, ptToIn(el.w));
  const h = Math.max(0.05, ptToIn(el.h));

  const textColor = normalizeHexColor(el.color, '0F172A')!;
  const bgColor = normalizeHexColor(el.backgroundColor);

  const paragraphs = buildTextParagraphs(el.content);

  const options: PptxGenJS.TextPropsOptions = {
    x,
    y,
    w,
    h,
    fontFace: sanitizeXmlText(el.fontFamily || defaultFont || 'Inter'),
    fontSize: Math.max(1, el.fontSize),
    color: textColor.hex,
    transparency: combineTransparency(textColor.transparency, el.opacity),
    bold: el.bold,
    italic: el.italic,
    underline: el.underline ? { style: 'sng' } : undefined,
    strike: el.strikethrough ? 'sngStrike' : undefined,
    align: el.align,
    valign: el.verticalAlign,
    rotate: normalizeRotation(el.rotation),
    flipH: el.flipX,
    flipV: el.flipY,
    margin: [3, 4, 3, 4],
    wrap: true,
    isTextBox: true,
    objectName: sanitizeXmlText(el.name || 'TextBox')
  };

  if (bgColor) {
    options.fill = {
      color: bgColor.hex,
      transparency: combineTransparency(bgColor.transparency, el.opacity)
    };
  }

  pptSlide.addText(paragraphs, options);
}

function addShapeElement(pptSlide: PptxGenJS.Slide, el: ShapeElement): void {
  const x = ptToIn(el.x);
  const y = ptToIn(el.y);
  const w = Math.max(0.05, ptToIn(el.w));
  const h = Math.max(0.05, ptToIn(el.h));

  const shapeName = mapShapeType(el.shapeType, el.cornerRadius);
  const fillColor = normalizeHexColor(el.fill);
  const strokeColor = normalizeHexColor(el.stroke);

  const options: PptxGenJS.ShapeProps = {
    x,
    y,
    w,
    h,
    rotate: normalizeRotation(el.rotation),
    flipH: el.flipX,
    flipV: el.flipY,
    objectName: sanitizeXmlText(el.name || 'Shape'),
    fill: fillColor
      ? {
          color: fillColor.hex,
          transparency: combineTransparency(fillColor.transparency, el.opacity)
        }
      : { type: 'none' },
    line:
      el.strokeWidth > 0 && strokeColor
        ? {
            color: strokeColor.hex,
            width: el.strokeWidth,
            transparency: combineTransparency(strokeColor.transparency, el.opacity)
          }
        : { type: 'none', width: 0 }
  };

  if ((shapeName === 'roundRect' || shapeName === 'wedgeRoundRectCallout') && el.cornerRadius > 0) {
    options.rectRadius = Math.min(ptToIn(el.cornerRadius), Math.min(w, h) / 2);
  }

  pptSlide.addShape(shapeName, options);
}

function addTableElement(
  pptSlide: PptxGenJS.Slide,
  el: TableElement,
  defaultFont: string
): void {
  const x = ptToIn(el.x);
  const y = ptToIn(el.y);
  const w = Math.max(0.2, ptToIn(el.w));
  const h = Math.max(0.2, ptToIn(el.h));

  const rows = Math.max(1, el.rows);
  const cols = Math.max(1, el.cols);

  const borderColor = normalizeHexColor(el.borderColor, 'CBD5E1')!;
  const headerBg = normalizeHexColor(el.headerBg, '2563EB')!;
  const headerColor = normalizeHexColor(el.headerColor, 'FFFFFF')!;

  const tableRows: PptxGenJS.TableRow[] = [];
  for (let r = 0; r < rows; r++) {
    const isHeader = el.headerRow && r === 0;
    const isStripe = el.striped && r % 2 === 1;
    const rowCells: PptxGenJS.TableCell[] = [];

    for (let c = 0; c < cols; c++) {
      const rawVal = el.data?.[r]?.[c] ?? '';
      const textVal = sanitizeXmlText(rawVal || (isHeader ? `Col ${c + 1}` : '-'));
      const cellBgHex = isHeader ? headerBg.hex : isStripe ? 'F8FAFC' : 'FFFFFF';
      const cellTextHex = isHeader ? headerColor.hex : '0F172A';

      rowCells.push({
        text: textVal,
        options: {
          fill: {
            color: cellBgHex,
            transparency: combineTransparency(isHeader ? headerBg.transparency : 0, el.opacity)
          },
          color: cellTextHex,
          bold: isHeader,
          fontFace: sanitizeXmlText(defaultFont || 'Inter'),
          fontSize: 12,
          align: 'left',
          valign: 'middle',
          margin: [0.06, 0.1, 0.06, 0.1],
          border: {
            type: 'solid',
            color: borderColor.hex,
            pt: 1
          }
        }
      });
    }
    tableRows.push(rowCells);
  }

  const colW = Array.from({ length: cols }, () => w / cols);
  const rowH = Array.from({ length: rows }, () => h / rows);

  pptSlide.addTable(tableRows, {
    x,
    y,
    w,
    h,
    colW,
    rowH,
    objectName: sanitizeXmlText(el.name || 'Table')
  });
}

function addPathElement(pptSlide: PptxGenJS.Slide, el: PathElement): void {
  const points = parseSvgPathToCustomPoints(el.d);
  if (points.length < 2) return;

  const x = ptToIn(el.x);
  const y = ptToIn(el.y);
  const w = Math.max(0.05, ptToIn(el.w));
  const h = Math.max(0.05, ptToIn(el.h));
  const strokeColor = normalizeHexColor(el.stroke, '0F172A')!;

  pptSlide.addShape('custGeom' as PptxGenJS.SHAPE_NAME, {
    x,
    y,
    w,
    h,
    points,
    rotate: normalizeRotation(el.rotation),
    flipH: el.flipX,
    flipV: el.flipY,
    fill: { type: 'none' },
    line: {
      color: strokeColor.hex,
      width: Math.max(0.5, el.strokeWidth),
      transparency: combineTransparency(strokeColor.transparency, el.opacity)
    },
    objectName: sanitizeXmlText(el.name || 'Path')
  });
}

async function addImageElement(
  pptSlide: PptxGenJS.Slide,
  el: ImageElement,
  imageCache: Map<string, ResolvedImage | null>,
  opts: { fetchImages: boolean; imageTimeoutMs: number },
  slideIndex: number,
  slideId: string,
  warnings: ExportWarning[]
): Promise<void> {
  const x = ptToIn(el.x);
  const y = ptToIn(el.y);
  const w = Math.max(0.05, ptToIn(el.w));
  const h = Math.max(0.05, ptToIn(el.h));

  const resolved = await resolveImageForExport(el.src, imageCache, {
    fetchImages: opts.fetchImages,
    timeoutMs: opts.imageTimeoutMs
  });

  if (!resolved.image) {
    warnings.push({
      slideIndex,
      slideId,
      elementId: el.id,
      code:
        resolved.reason === 'unsupported_format'
          ? 'IMAGE_UNSUPPORTED_FORMAT'
          : 'IMAGE_FETCH_FAILED',
      message: `Image "${el.name}" could not be embedded directly (${resolved.reason ?? 'unknown'}). Added placeholder frame.`
    });

    pptSlide.addText(sanitizeXmlText(`[Image: ${el.altText || el.name}]`), {
      x,
      y,
      w,
      h,
      fontSize: 12,
      color: '64748B',
      align: 'center',
      valign: 'middle',
      fill: { color: 'F1F5F9' },
      line: { color: 'CBD5E1', width: 1, dashType: 'dash' },
      objectName: sanitizeXmlText(el.name || 'ImagePlaceholder')
    });
    return;
  }

  const imageOpts: PptxGenJS.ImageProps = {
    data: resolved.image.dataUrl,
    x,
    y,
    w,
    h,
    rotate: normalizeRotation(el.rotation),
    flipH: el.flipX,
    flipV: el.flipY,
    rounding: el.borderRadius > 0,
    transparency: Math.round((1 - Math.max(0, Math.min(1, el.opacity))) * 100),
    altText: sanitizeXmlText(el.altText ?? el.name ?? ''),
    objectName: sanitizeXmlText(el.name || 'Image')
  };

  if (el.fit === 'contain' || el.fit === 'cover') {
    imageOpts.sizing = {
      type: el.fit,
      w,
      h
    };
  }

  pptSlide.addImage(imageOpts);
}

function addMediaFallback(
  pptSlide: PptxGenJS.Slide,
  el: Extract<SlideElement, { type: 'video' | 'audio' }>,
  slideIndex: number,
  slideId: string,
  warnings: ExportWarning[]
): void {
  warnings.push({
    slideIndex,
    slideId,
    elementId: el.id,
    code: 'MEDIA_NOT_EMBEDDED',
    message: `${el.type.toUpperCase()} element "${el.name}" exported as a linked reference card.`
  });

  pptSlide.addText(
    sanitizeXmlText(`${el.type === 'video' ? 'Video' : 'Audio'}: ${el.name}\n${el.src}`),
    {
      x: ptToIn(el.x),
      y: ptToIn(el.y),
      w: Math.max(0.5, ptToIn(el.w)),
      h: Math.max(0.3, ptToIn(el.h)),
      fontSize: 12,
      color: 'F8FAFC',
      align: 'center',
      valign: 'middle',
      fill: { color: '1E293B' },
      line: { color: '475569', width: 1 },
      objectName: sanitizeXmlText(el.name)
    }
  );
}

/**
 * Exports a Deckforge Deck to a standard ECMA-376 OOXML PowerPoint (.pptx) binary buffer.
 */
export async function exportDeckToPptx(
  inputDeck: Deck,
  rawOptions: PptxExportOptions = {}
): Promise<PptxExportResult> {
  const deck = DeckSchema.parse(inputDeck);
  const { onProgress, ...zodInput } = rawOptions;
  const opts = PptxExportOptionsSchema.parse(zodInput);

  const pptx = createPptxInstance();
  const widthIn = ptToIn(deck.width);
  const heightIn = ptToIn(deck.height);

  pptx.defineLayout({
    name: 'DECKFORGE_STAGE',
    width: widthIn,
    height: heightIn
  });
  pptx.layout = 'DECKFORGE_STAGE';

  pptx.title = sanitizeXmlText(deck.title || 'Untitled presentation');
  pptx.author = sanitizeXmlText(opts.author);
  pptx.company = sanitizeXmlText(opts.company);
  if (opts.subject) {
    pptx.subject = sanitizeXmlText(opts.subject);
  }
  pptx.theme = {
    headFontFace: sanitizeXmlText(deck.theme.fonts.heading || 'Inter'),
    bodyFontFace: sanitizeXmlText(deck.theme.fonts.body || 'Inter')
  };

  const warnings: ExportWarning[] = [];
  const imageCache = new Map<string, ResolvedImage | null>();
  const defaultFont = deck.theme.fonts.body || 'Inter';
  const totalSlides = deck.slideOrder.length;

  for (let slideIndex = 0; slideIndex < totalSlides; slideIndex++) {
    const slideId = deck.slideOrder[slideIndex]!;
    const slide = deck.slides[slideId];
    if (!slide) continue;

    const pptSlide = pptx.addSlide();

    const bgColor = normalizeHexColor(
      slide.background || deck.theme.colors.background,
      'FFFFFF'
    );
    if (bgColor) {
      pptSlide.background = {
        color: bgColor.hex,
        transparency: bgColor.transparency
      };
    }

    if (slide.hidden) {
      pptSlide.hidden = true;
    }

    if (slide.notes && slide.notes.trim().length > 0) {
      pptSlide.addNotes(sanitizeXmlText(slide.notes));
    }

    const sortedElements = Object.values(slide.elements).sort((a, b) =>
      a.z.localeCompare(b.z)
    );

    for (const el of sortedElements) {
      if (el.hidden) continue;

      switch (el.type) {
        case 'text':
          addTextElement(pptSlide, el, defaultFont);
          break;
        case 'shape':
          addShapeElement(pptSlide, el);
          break;
        case 'table':
          addTableElement(pptSlide, el, defaultFont);
          break;
        case 'path':
          addPathElement(pptSlide, el);
          break;
        case 'image':
          await addImageElement(
            pptSlide,
            el,
            imageCache,
            opts,
            slideIndex,
            slideId,
            warnings
          );
          break;
        case 'video':
        case 'audio':
          addMediaFallback(pptSlide, el, slideIndex, slideId, warnings);
          break;
      }
    }

    onProgress?.(slideIndex + 1, totalSlides);
  }

  const output = await pptx.write({
    outputType: 'uint8array',
    compression: opts.compression
  });

  const data =
    output instanceof Uint8Array
      ? output
      : output instanceof ArrayBuffer
      ? new Uint8Array(output)
      : new Uint8Array();

  return { data, warnings };
}
