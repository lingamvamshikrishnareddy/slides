import { describe, it, expect } from 'vitest';
import { Deck, createInitialDeck, getFractionalIndexBetween } from '@deckforge/doc-model';
import { exportDeckToPptx } from '@deckforge/exporters';
import { importPptxToDeck } from '@deckforge/importers';

const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

describe('PPTX Export -> Import Roundtrip', () => {
  it('round-trips a multi-slide Deckforge presentation with text, shapes, images, tables, and notes', async () => {
    const deck: Deck = createInitialDeck('Roundtrip Deck');
    const s1Id = deck.slideOrder[0]!;
    const s2Id = 'slide-two';
    const z1 = getFractionalIndexBetween(null, null);
    const z2 = getFractionalIndexBetween(z1, null);
    const z3 = getFractionalIndexBetween(z2, null);
    const z4 = getFractionalIndexBetween(z3, null);

    deck.slides[s1Id]!.background = '#0f172a';
    deck.slides[s1Id]!.notes = 'Opening remarks for slide 1';

    deck.slideOrder.push(s2Id);
    deck.slides[s2Id] = {
      id: s2Id,
      name: 'Slide 2',
      background: '#fefce8',
      notes: 'Second slide notes',
      hidden: false,
      transition: 'none',
      transitionDuration: 0.5,
      elements: {
        'el-list': {
          id: 'el-list',
          type: 'text',
          name: 'Bullets',
          x: 60,
          y: 50,
          w: 400,
          h: 160,
          rotation: 0,
          flipX: false,
          flipY: false,
          opacity: 1,
          locked: false,
          hidden: false,
          z: z1,
          content: '• Alpha item\n• Beta item',
          fontSize: 20,
          fontFamily: 'Arial',
          color: '#1e293b',
          bold: true,
          italic: false,
          underline: true,
          strikethrough: false,
          align: 'left',
          verticalAlign: 'top'
        },
        'el-star': {
          id: 'el-star',
          type: 'shape',
          name: 'Gold Star',
          shapeType: 'star',
          x: 520,
          y: 60,
          w: 140,
          h: 140,
          rotation: 0,
          flipX: false,
          flipY: false,
          opacity: 1,
          locked: false,
          hidden: false,
          z: z2,
          fill: '#f59e0b',
          stroke: '#b45309',
          strokeWidth: 2,
          cornerRadius: 0
        },
        'el-pic': {
          id: 'el-pic',
          type: 'image',
          name: 'Logo',
          src: TINY_PNG_DATA_URL,
          x: 700,
          y: 60,
          w: 180,
          h: 120,
          rotation: 0,
          flipX: false,
          flipY: false,
          opacity: 1,
          locked: false,
          hidden: false,
          z: z3,
          fit: 'contain',
          borderRadius: 0,
          borderColor: 'transparent',
          borderWidth: 0
        },
        'el-tbl': {
          id: 'el-tbl',
          type: 'table',
          name: 'Summary Table',
          x: 60,
          y: 250,
          w: 480,
          h: 160,
          rotation: 0,
          flipX: false,
          flipY: false,
          opacity: 1,
          locked: false,
          hidden: false,
          z: z4,
          rows: 2,
          cols: 2,
          data: [
            ['Quarter', 'Target'],
            ['Q4', '100%']
          ],
          headerRow: true,
          striped: false,
          borderColor: '#cbd5e1',
          headerBg: '#2563eb',
          headerColor: '#ffffff'
        }
      }
    };

    const { data: pptxBytes } = await exportDeckToPptx(deck);
    const { deck: imported, warnings } = await importPptxToDeck(pptxBytes, {
      titleOverride: 'Roundtrip Deck'
    });

    expect(warnings).toHaveLength(0);
    expect(imported.slideOrder).toHaveLength(2);

    const impS1 = imported.slides[imported.slideOrder[0]!]!;
    expect(impS1.background.toLowerCase()).toBe('#0f172a');
    expect(impS1.notes).toContain('Opening remarks for slide 1');

    const impS2 = imported.slides[imported.slideOrder[1]!]!;
    expect(impS2.background.toLowerCase()).toBe('#fefce8');
    expect(impS2.notes).toContain('Second slide notes');

    const els = Object.values(impS2.elements);
    const textEl = els.find((e) => e.type === 'text');
    expect(textEl?.type).toBe('text');
    if (textEl?.type === 'text') {
      expect(textEl.content).toContain('Alpha item');
      expect(textEl.content).toContain('Beta item');
      expect(textEl.bold).toBe(true);
      expect(textEl.underline).toBe(true);
    }

    const starEl = els.find((e) => e.type === 'shape');
    expect(starEl?.type).toBe('shape');
    if (starEl?.type === 'shape') {
      expect(starEl.shapeType).toBe('star');
      expect(starEl.fill.toLowerCase()).toBe('#f59e0b');
    }

    const imgEl = els.find((e) => e.type === 'image');
    expect(imgEl?.type).toBe('image');
    if (imgEl?.type === 'image') {
      expect(imgEl.src.startsWith('data:image/png;base64,')).toBe(true);
    }

    const tblEl = els.find((e) => e.type === 'table');
    expect(tblEl?.type).toBe('table');
    if (tblEl?.type === 'table') {
      expect(tblEl.rows).toBe(2);
      expect(tblEl.cols).toBe(2);
      expect(tblEl.data[0]).toEqual(['Quarter', 'Target']);
      expect(tblEl.data[1]).toEqual(['Q4', '100%']);
    }
  });
});
