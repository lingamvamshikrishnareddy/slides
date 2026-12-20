import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { EditorShell } from '../editor/EditorShell.js';
import { useEditorUIStore } from '../state/editorStore.js';
import { createInitialDeck } from '@deckforge/doc-model';

describe('EditorShell', () => {
  beforeEach(() => {
    useEditorUIStore.setState({ activeWorkspace: 'editor', isPresenting: false });
  });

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
    expect(screen.getByRole('button', { name: /AI Presenter/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /Library/i })).toBeDefined();
  });

  it('opens AI Presenter hub, configures voice persona, and launches Live Voice Room', async () => {
    const deck = createInitialDeck('AI Pitch Deck');
    render(<EditorShell initialDeck={deck} />);

    fireEvent.click(screen.getByRole('button', { name: /AI Present$/i }));

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: 'Live AI Presenter Session' })).toBeDefined();
    });

    expect(screen.getByRole('button', { name: 'I understood' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Explain again' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Example please' })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /Type a question/i }));
    const input = screen.getByRole('textbox', { name: 'Ask a question about this presentation' });
    fireEvent.change(input, { target: { value: 'What is this presentation about?' } });
    fireEvent.submit(input.closest('form')!);

    await waitFor(() => {
      expect(screen.getAllByText(/Based on page 1/i).length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole('button', { name: /Exit full screen/i }));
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
