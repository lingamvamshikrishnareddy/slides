import * as Y from 'yjs';
import type { Command } from './context.js';
import { SlideElement } from '@deckforge/doc-model';

export interface CreateSlideArgs {
  afterIndex?: number;
  name?: string;
  background?: string;
}

export const createSlideCommand: Command<CreateSlideArgs> = (ctx, args) => {
  const slideId = 'slide-' + Math.random().toString(36).substring(2, 9);
  const slideOrder = ctx.doc.getArray<string>('slideOrder');
  const slidesMap = ctx.doc.getMap<Y.Map<any>>('slides');

  const newSlideMap = new Y.Map<any>();
  newSlideMap.set('id', slideId);
  newSlideMap.set('name', args.name ?? `Slide ${slideOrder.length + 1}`);
  newSlideMap.set('background', args.background ?? '#ffffff');
  newSlideMap.set('notes', '');
  newSlideMap.set('hidden', false);
  newSlideMap.set('elements', new Y.Map<any>());

  slidesMap.set(slideId, newSlideMap);

  const insertIndex = args.afterIndex !== undefined && args.afterIndex >= 0
    ? Math.min(args.afterIndex + 1, slideOrder.length)
    : slideOrder.length;

  slideOrder.insert(insertIndex, [slideId]);
};

export interface DuplicateSlideArgs {
  slideId: string;
}

export const duplicateSlideCommand: Command<DuplicateSlideArgs> = (ctx, args) => {
  const slideOrder = ctx.doc.getArray<string>('slideOrder');
  const slidesMap = ctx.doc.getMap<Y.Map<any>>('slides');

  const sourceSlideMap = slidesMap.get(args.slideId);
  if (!sourceSlideMap) return;

  const currentOrder = slideOrder.toArray();
  const sourceIndex = currentOrder.indexOf(args.slideId);
  if (sourceIndex === -1) return;

  const newSlideId = 'slide-' + Math.random().toString(36).substring(2, 9);
  const newSlideMap = new Y.Map<any>();
  newSlideMap.set('id', newSlideId);
  newSlideMap.set('name', `${sourceSlideMap.get('name') ?? 'Slide'} (Copy)`);
  newSlideMap.set('background', sourceSlideMap.get('background') ?? '#ffffff');
  newSlideMap.set('notes', sourceSlideMap.get('notes') ?? '');
  newSlideMap.set('hidden', sourceSlideMap.get('hidden') ?? false);

  const sourceElements = sourceSlideMap.get('elements') as Y.Map<SlideElement>;
  const newElementsMap = new Y.Map<any>();

  if (sourceElements) {
    sourceElements.forEach((el) => {
      const newElId = 'el-' + Math.random().toString(36).substring(2, 9);
      newElementsMap.set(newElId, {
        ...el,
        id: newElId,
        x: el.x + 10,
        y: el.y + 10
      });
    });
  }

  newSlideMap.set('elements', newElementsMap);
  slidesMap.set(newSlideId, newSlideMap);
  slideOrder.insert(sourceIndex + 1, [newSlideId]);
};

export interface DeleteSlideArgs {
  slideId: string;
}

export const deleteSlideCommand: Command<DeleteSlideArgs> = (ctx, args) => {
  const slideOrder = ctx.doc.getArray<string>('slideOrder');
  const slidesMap = ctx.doc.getMap<Y.Map<any>>('slides');

  const currentOrder = slideOrder.toArray();
  const index = currentOrder.indexOf(args.slideId);
  if (index === -1) return;

  // Don't delete if it's the only slide
  if (currentOrder.length <= 1) return;

  slideOrder.delete(index, 1);
  slidesMap.delete(args.slideId);
};

export interface ReorderSlideArgs {
  fromIndex: number;
  toIndex: number;
}

export const reorderSlideCommand: Command<ReorderSlideArgs> = (ctx, args) => {
  const slideOrder = ctx.doc.getArray<string>('slideOrder');
  const len = slideOrder.length;
  if (args.fromIndex < 0 || args.fromIndex >= len || args.toIndex < 0 || args.toIndex >= len) return;
  if (args.fromIndex === args.toIndex) return;

  const currentOrder = slideOrder.toArray();
  const slideId = currentOrder[args.fromIndex]!;

  slideOrder.delete(args.fromIndex, 1);
  slideOrder.insert(args.toIndex, [slideId]);
};
