import { Deck, DeckSchema } from '@deckforge/doc-model';

const AUTOSAVE_STORAGE_KEY = 'deckforge:autosave:v1';

/**
 * Loads and Zod-validates the locally autosaved deck from browser localStorage.
 * Returns null if missing, invalid, or storage is unavailable.
 */
export function loadAutosavedDeck(): Deck | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    const raw = window.localStorage.getItem(AUTOSAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsedJson: unknown = JSON.parse(raw);
    const result = DeckSchema.safeParse(parsedJson);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

/**
 * Persists the current deck snapshot to browser localStorage.
 */
export function saveAutosavedDeck(deck: Deck): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return false;
    }
    window.localStorage.setItem(AUTOSAVE_STORAGE_KEY, JSON.stringify(deck));
    return true;
  } catch {
    return false;
  }
}

export function clearAutosavedDeck(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(AUTOSAVE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}
