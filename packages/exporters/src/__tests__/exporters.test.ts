import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { Deck, createInitialDeck, getFractionalIndexBetween } from '@deckforge/doc-model';
import {
  exportDeckToPptx,
  exportSlidesToPdf,
  exportSlidesToPngZip,
  normalizeHexColor
} from '../index.js';

// 1x1 red PNG as valid binary base64 data URL
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const TINY_PNG_DATA_URL = `data:image/png;base64,${TINY_PNG_BASE64}`;

function buildMixedDeck(slideCount: number): Deck {
  const base = createInitialDeck('Mixed Stress Test Presentation');
  const z1 = getFractionalIndexBetween(null, null);
  const z2 = getFractionalIndexBetween(z1, null);
  const z3 = getFractionalIndexBetween(z2, null);
  const z4 = getFractionalIndexBetween(z3, null);
  const z5 = getFractionalIndexBetween(z4, null);
  const z6 = getFractionalIndexBetween(z5, null);

  const shapeTypes = [
    'rect',
    'ellipse',
    'triangle',
    'star',
    'arrow',
    'diamond',
    'hexagon',
    'callout'
  ] as const;

  const slides: Deck['slides'] = {};
  const slideOrder: string[] = [];

  for (let i = 0; i < slideCount; i++) {
    const slideId = `slide-${i + 1}`;
    slideOrder.push(slideId);
    const shapeType = shapeTypes[i % shapeTypes.length]!;

    slides[slideId] = {
      id: slideId,
      name: `Slide ${i + 1}`,
      background: i % 2 === 0 ? '#ffffff' : '#0f172a',
      notes: `Speaker notes for slide ${i + 1}`,
      hidden: i === slideCount - 1 && slideCount > 5,
      transition: 'none',
      transitionDuration: 0.5,
      elements: {
        [`txt-${i}`]: {
          id: `txt-${i}`,
          type: 'text',
          name: `Title ${i + 1}`,
          x: 40,
          y: 30,
          w: 440,
          h: 120,
          rotation: 0,
          flipX: false,
          flipY: false,
          opacity: 1,
          locked: false,
          hidden: false,
          z: z1,
          content: `Slide ${i + 1} Headline\x00\n• Bullet item one\n• Bullet item two\n1. First step`,
          fontSize: 24,
          fontFamily: 'Inter',
          color: i % 2 === 0 ? '#0f172a' : '#f8fafc',
          bold: true,
          italic: i % 2 === 1,
          underline: true,
          strikethrough: false,
          align: 'left',
          verticalAlign: 'top',
          backgroundColor: i % 2 === 0 ? '#eff6ff' : undefined
        },
        [`shp-${i}`]: {
          id: `shp-${i}`,
          type: 'shape',
          name: `Shape ${shapeType}`,
          shapeType,
          x: 520,
          y: 30,
          w: 160,
          h: 120,
          rotation: 15,
          flipX: false,
          flipY: false,
          opacity: 0.9,
          locked: false,
          hidden: false,
          z: z2,
          fill: '#3b82f6',
          stroke: '#1d4ed8',
          strokeWidth: 2,
          cornerRadius: shapeType === 'rect' ? 12 : 0
        },
        [`img-${i}`]: {
          id: `img-${i}`,
          type: 'image',
          name: `Embedded Image ${i + 1}`,
          src: TINY_PNG_DATA_URL,
          x: 710,
          y: 30,
          w: 200,
          h: 150,
          rotation: 0,
          flipX: false,
          flipY: false,
          opacity: 1,
          locked: false,
          hidden: false,
          z: z3,
          fit: 'contain',
          borderRadius: 8,
          borderColor: 'transparent',
          borderWidth: 0,
          altText: 'Red pixel'
        },
        [`tbl-${i}`]: {
          id: `tbl-${i}`,
          type: 'table',
          name: `Data Table ${i + 1}`,
          x: 40,
          y: 220,
          w: 500,
          h: 180,
          rotation: 0,
          flipX: false,
          flipY: false,
          opacity: 1,
          locked: false,
          hidden: false,
          z: z4,
          rows: 3,
          cols: 3,
          data: [
            ['Metric', 'Q1', 'Q2'],
            ['Revenue', '$1.2M', '$1.6M'],
            ['Growth', '18%', '33%']
          ],
          headerRow: true,
          striped: true,
          borderColor: '#cbd5e1',
          headerBg: '#2563eb',
          headerColor: '#ffffff'
        },
        [`path-${i}`]: {
          id: `path-${i}`,
          type: 'path',
          name: 'Ink Stroke',
          x: 580,
          y: 240,
          w: 200,
          h: 100,
          rotation: 0,
          flipX: false,
          flipY: false,
          opacity: 1,
          locked: false,
          hidden: false,
          z: z5,
          d: 'M 0 0 L 100 50 L 200 10',
          stroke: '#ef4444',
          strokeWidth: 3,
          strokeLinecap: 'round',
          strokeLinejoin: 'round'
        },
        [`hidden-${i}`]: {
          id: `hidden-${i}`,
          type: 'text',
          name: 'Hidden note',
          x: 40,
          y: 450,
          w: 200,
          h: 40,
          rotation: 0,
          flipX: false,
          flipY: false,
          opacity: 1,
          locked: false,
          hidden: true,
          z: z6,
          content: 'Should not export',
          fontSize: 12,
          fontFamily: 'Inter',
          color: '#000000',
          bold: false,
          italic: false,
          underline: false,
          strikethrough: false,
          align: 'left',
          verticalAlign: 'top'
        }
      }
    };
  }

  return {
    ...base,
    slideOrder,
    slides
  };
}

describe('@deckforge/exporters', () => {
  it('normalizes CSS colors to OOXML 6-digit hex and transparency', () => {
    expect(normalizeHexColor('#3b82f6')).toEqual({ hex: '3B82F6', transparency: 0 });
    expect(normalizeHexColor('#abc')).toEqual({ hex: 'AABBCC', transparency: 0 });
    expect(normalizeHexColor('rgba(255, 0, 0, 0.5)')).toEqual({
      hex: 'FF0000',
      transparency: 50
    });
    expect(normalizeHexColor('transparent')).toBeNull();
  });

  it('exports a 25-slide mixed deck to a valid OOXML .pptx binary archive', async () => {
    const deck = buildMixedDeck(25);
    const progressCalls: number[] = [];

    const { data, warnings } = await exportDeckToPptx(deck, {
      compression: true,
      fetchImages: false,
      onProgress: (cur) => progressCalls.push(cur)
    });

    expect(data).toBeInstanceOf(Uint8Array);
    expect(data.byteLength).toBeGreaterThan(10_000);
    // ZIP magic bytes 'PK'
    expect(data[0]).toBe(0x50);
    expect(data[1]).toBe(0x4b);
    expect(warnings).toHaveLength(0);
    expect(progressCalls).toHaveLength(25);

    const zip = await JSZip.loadAsync(data);
    expect(zip.file('[Content_Types].xml')).toBeTruthy();
    expect(zip.file('ppt/presentation.xml')).toBeTruthy();

    const presXml = await zip.file('ppt/presentation.xml')!.async('string');
    // 960 pt * 12700 = 12192000 EMU, 540 pt * 12700 = 6858000 EMU
    expect(presXml).toContain('cx="12192000"');
    expect(presXml).toContain('cy="6858000"');

    const sldIdMatches = presXml.match(/<p:sldId\b/g) ?? [];
    expect(sldIdMatches).toHaveLength(25);

    const slide1Xml = await zip.file('ppt/slides/slide1.xml')!.async('string');
    expect(slide1Xml).toContain('Slide 1 Headline');
    expect(slide1Xml).not.toContain('\x00');
    expect(slide1Xml).not.toContain('Should not export');
    expect(slide1Xml).toContain('<a:tbl>');
    expect(slide1Xml).toContain('Revenue');

    const notes1Xml = await zip.file('ppt/notesSlides/notesSlide1.xml')?.async('string');
    expect(notes1Xml).toContain('Speaker notes for slide 1');
  });

  it('handles 100-slide stress test export without crashing', async () => {
    const deck = buildMixedDeck(100);
    const { data } = await exportDeckToPptx(deck, {
      compression: true,
      fetchImages: false
    });

    expect(data.byteLength).toBeGreaterThan(20_000);
    const zip = await JSZip.loadAsync(data);
    expect(zip.file('ppt/slides/slide100.xml')).toBeTruthy();
  });

  it('gracefully warns when an external image cannot be fetched', async () => {
    const deck = createInitialDeck('Offline Image Test');
    const slideId = deck.slideOrder[0]!;
    deck.slides[slideId]!.elements['img-offline'] = {
      id: 'img-offline',
      type: 'image',
      name: 'Remote Photo',
      src: 'https://example.invalid/photo.png',
      x: 100,
      y: 100,
      w: 300,
      h: 200,
      rotation: 0,
      flipX: false,
      flipY: false,
      opacity: 1,
      locked: false,
      hidden: false,
      z: 'zz',
      fit: 'contain',
      borderRadius: 0,
      borderColor: 'transparent',
      borderWidth: 0
    };

    const { data, warnings } = await exportDeckToPptx(deck, {
      fetchImages: false
    });
    expect(data.byteLength).toBeGreaterThan(5000);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]!.code).toBe('IMAGE_FETCH_FAILED');
  });

  it('generates a multi-page PDF matching 960x540 pt slide dimensions', async () => {
    const pdfBytes = await exportSlidesToPdf(
      [
        { dataUrl: TINY_PNG_DATA_URL },
        { dataUrl: TINY_PNG_DATA_URL },
        { dataUrl: TINY_PNG_DATA_URL }
      ],
      960,
      540
    );

    expect(pdfBytes.byteLength).toBeGreaterThan(500);
    const pdfHeader = new TextDecoder().decode(pdfBytes.slice(0, 5));
    expect(pdfHeader).toBe('%PDF-');
    const fullText = new TextDecoder().decode(pdfBytes);
    expect(fullText).toContain('/Count 3');
    expect(fullText).toContain('960');
    expect(fullText).toContain('540');
  });

  it('packages slide PNG bytes into a zip archive', async () => {
    const dummyPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    const zipBytes = await exportSlidesToPngZip([
      { index: 0, pngData: dummyPng },
      { index: 1, pngData: dummyPng }
    ]);

    const zip = await JSZip.loadAsync(zipBytes);
    expect(zip.file('slide-01.png')).toBeTruthy();
    expect(zip.file('slide-02.png')).toBeTruthy();
  });
});
