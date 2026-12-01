import { describe, it, expect, beforeEach } from 'vitest';
import { createInitialDeck } from '@deckforge/doc-model';
import {
  clearAutosavedDeck,
  loadAutosavedDeck,
  saveAutosavedDeck
} from '../state/localPersistence.js';

describe('localPersistence', () => {
  beforeEach(() => {
    clearAutosavedDeck();
  });

  it('saves and restores a valid Deck from localStorage', () => {
    const deck = createInitialDeck('Saved Deck Title');
    const slideId = deck.slideOrder[0]!;
    deck.slides[slideId]!.notes = 'Slide 1 speaker notes';

    expect(saveAutosavedDeck(deck)).toBe(true);
    const loaded = loadAutosavedDeck();
    expect(loaded).not.toBeNull();
    expect(loaded?.title).toBe('Saved Deck Title');
    expect(loaded?.slides[slideId]?.notes).toBe('Slide 1 speaker notes');
  });

  it('returns null for corrupted or invalid schema data in localStorage', () => {
    window.localStorage.setItem('deckforge:autosave:v1', '{not valid json');
    expect(loadAutosavedDeck()).toBeNull();

    window.localStorage.setItem('deckforge:autosave:v1', JSON.stringify({ bad: true }));
    expect(loadAutosavedDeck()).toBeNull();
  });
});
