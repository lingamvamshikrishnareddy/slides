import { describe, it, expect, beforeEach } from 'vitest';
import {
  createInitialDeck,
  deckJsonToYDoc,
  yDocToDeckJson
} from '@deckforge/doc-model';
import {
  CommandManager,
  createSlideCommand,
  duplicateSlideCommand,
  deleteSlideCommand,
  reorderSlideCommand,
  createElementCommand,
  updateElementTransformCommand,
  updateElementStyleCommand,
  deleteElementCommand,
  reorderElementZCommand
} from '../index.js';

describe('packages/commands', () => {
  let doc: ReturnType<typeof deckJsonToYDoc>;
  let manager: CommandManager;

  beforeEach(() => {
    const initial = createInitialDeck('Command Test');
    doc = deckJsonToYDoc(initial);
    manager = new CommandManager(doc);
  });

  it('creates and undoes slide creation', () => {
    const initialDeck = yDocToDeckJson(doc);
    expect(initialDeck.slideOrder.length).toBe(1);

    manager.execute(createSlideCommand, { name: 'Slide 2' });
    const withSlide2 = yDocToDeckJson(doc);
    expect(withSlide2.slideOrder.length).toBe(2);

    expect(manager.canUndo()).toBe(true);
    manager.undo();

    const undoneDeck = yDocToDeckJson(doc);
    expect(undoneDeck.slideOrder.length).toBe(1);

    manager.redo();
    const redoneDeck = yDocToDeckJson(doc);
    expect(redoneDeck.slideOrder.length).toBe(2);
  });

  it('creates, transforms, and deletes elements with undo support', () => {
    const slideId = yDocToDeckJson(doc).slideOrder[0]!;

    manager.execute(createElementCommand, {
      slideId,
      element: {
        type: 'shape',
        shapeType: 'rect',
        name: 'Box',
        x: 100,
        y: 100,
        w: 200,
        h: 150,
        rotation: 0,
        flipX: false,
        flipY: false,
        opacity: 1,
        locked: false,
        hidden: false,
        fill: '#ff0000',
        stroke: '#000000',
        strokeWidth: 2,
        cornerRadius: 8
      }
    });

    let deck = yDocToDeckJson(doc);
    const elements = Object.values(deck.slides[slideId]!.elements);
    const box = elements.find((e) => e.name === 'Box');
    expect(box).toBeDefined();
    expect(box?.x).toBe(100);

    // Transform
    manager.execute(updateElementTransformCommand, {
      slideId,
      elementId: box!.id,
      patch: { x: 300, y: 250 }
    });

    deck = yDocToDeckJson(doc);
    expect(deck.slides[slideId]!.elements[box!.id]?.x).toBe(300);

    // Undo transform
    manager.undo();
    deck = yDocToDeckJson(doc);
    expect(deck.slides[slideId]!.elements[box!.id]?.x).toBe(100);

    // Update style
    manager.execute(updateElementStyleCommand, {
      slideId,
      elementId: box!.id,
      patch: { fill: '#00ff00' }
    });
    deck = yDocToDeckJson(doc);
    expect((deck.slides[slideId]!.elements[box!.id] as any).fill).toBe('#00ff00');

    // Reorder Z
    manager.execute(reorderElementZCommand, {
      slideId,
      elementId: box!.id,
      direction: 'back'
    });

    // Delete
    manager.execute(deleteElementCommand, {
      slideId,
      elementId: box!.id
    });
    deck = yDocToDeckJson(doc);
    expect(deck.slides[slideId]!.elements[box!.id]).toBeUndefined();
  });

  it('duplicates, reorders, and deletes slides', () => {
    const firstSlideId = yDocToDeckJson(doc).slideOrder[0]!;

    manager.execute(duplicateSlideCommand, { slideId: firstSlideId });
    let deck = yDocToDeckJson(doc);
    expect(deck.slideOrder.length).toBe(2);

    manager.execute(reorderSlideCommand, { fromIndex: 0, toIndex: 1 });
    deck = yDocToDeckJson(doc);
    expect(deck.slideOrder[1]).toBe(firstSlideId);

    manager.execute(deleteSlideCommand, { slideId: firstSlideId });
    deck = yDocToDeckJson(doc);
    expect(deck.slideOrder.length).toBe(1);
    expect(deck.slideOrder[0]).not.toBe(firstSlideId);
  });
});
