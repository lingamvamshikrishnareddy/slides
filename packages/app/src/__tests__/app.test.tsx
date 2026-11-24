import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EditorShell } from '../editor/EditorShell.js';
import { createInitialDeck } from '@deckforge/doc-model';

describe('EditorShell', () => {
  it('renders toolbar, filmstrip, and canvas', () => {
    const deck = createInitialDeck('My Test Presentation');
    render(<EditorShell initialDeck={deck} />);

    expect(screen.getByText('Deckforge')).toBeDefined();
    expect(screen.getByRole('textbox', { name: 'Presentation title' })).toBeDefined();
    expect(screen.getByRole('complementary', { name: 'Slide filmstrip' })).toBeDefined();
    expect(screen.getByRole('main', { name: 'Slide canvas' })).toBeDefined();
  });
});
