import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { EditorShell } from '../editor/EditorShell.js';
import { createInitialDeck } from '@deckforge/doc-model';

describe('EditorShell', () => {
  it('renders toolbar, filmstrip, canvas, and quick export actions', () => {
    const deck = createInitialDeck('My Test Presentation');
    render(<EditorShell initialDeck={deck} />);

    expect(screen.getByText('Deckforge')).toBeDefined();
    expect(screen.getByRole('textbox', { name: 'Presentation title' })).toBeDefined();
    expect(screen.getByRole('complementary', { name: 'Slide filmstrip' })).toBeDefined();
    expect(screen.getByRole('main', { name: 'Slide canvas' })).toBeDefined();
    expect(
      screen.getByRole('button', { name: 'Download PowerPoint (.pptx)' })
    ).toBeDefined();
    expect(screen.getByRole('button', { name: 'More export options' })).toBeDefined();
  });

  it('displays PowerPoint, PDF, PNG zip, .deck, and PPTX import actions in File menu', () => {
    const deck = createInitialDeck('Export Menu Test');
    render(<EditorShell initialDeck={deck} />);

    const fileBtn = screen.getByRole('button', { name: /File/i });
    fireEvent.click(fileBtn);

    expect(screen.getByRole('menuitem', { name: 'Open / Import .pptx...' })).toBeDefined();
    expect(
      screen.getByRole('menuitem', { name: 'Download PowerPoint (.pptx)' })
    ).toBeDefined();
    expect(screen.getByRole('menuitem', { name: 'Download PDF (.pdf)' })).toBeDefined();
    expect(
      screen.getByRole('menuitem', { name: 'Export as Images (.png zip)' })
    ).toBeDefined();
    expect(screen.getByRole('menuitem', { name: 'Save .deck Project' })).toBeDefined();
  });
});
