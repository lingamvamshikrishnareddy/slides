import { describe, it, expect } from 'vitest';
import { t } from '../index.js';

describe('i18n', () => {
  it('translates known keys', () => {
    expect(t('newSlide')).toBe('New Slide');
    expect(t('saveDeck')).toBe('Save Deck');
  });
});
