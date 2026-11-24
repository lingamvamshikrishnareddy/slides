import { describe, it, expect } from 'vitest';
import {
  createInitialDeck,
  deckJsonToYDoc,
  yDocToDeckJson,
  exportDeckZip,
  importDeckZip,
  DeckSchema
} from '../index.js';

describe('doc-model', () => {
  it('creates valid initial deck', () => {
    const deck = createInitialDeck('Test Deck');
    const parsed = DeckSchema.parse(deck);
    expect(parsed.title).toBe('Test Deck');
    expect(parsed.slideOrder.length).toBe(1);
    const firstSlideId = parsed.slideOrder[0]!;
    expect(parsed.slides[firstSlideId]).toBeDefined();
  });

  it('round-trips between JSON and Yjs doc', () => {
    const deck = createInitialDeck('Round-trip Deck');
    const yDoc = deckJsonToYDoc(deck);
    const roundTripped = yDocToDeckJson(yDoc);

    expect(roundTripped.title).toBe(deck.title);
    expect(roundTripped.slideOrder).toEqual(deck.slideOrder);
    expect(Object.keys(roundTripped.slides)).toEqual(Object.keys(deck.slides));
  });

  it('exports and imports .deck zip package losslessly', async () => {
    const deck = createInitialDeck('Zip Test Deck');
    const yDoc = deckJsonToYDoc(deck);

    const zipData = await exportDeckZip(deck, yDoc);
    expect(zipData.byteLength).toBeGreaterThan(0);

    const imported = await importDeckZip(zipData);
    expect(imported.deck.title).toBe(deck.title);
    expect(imported.deck.slideOrder).toEqual(deck.slideOrder);
    expect(imported.deck.width).toBe(960);
    expect(imported.deck.height).toBe(540);
  });
});
