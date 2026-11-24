import * as Y from 'yjs';
import type { Command } from './context.js';
import { SlideElement, getFractionalIndexBetween } from '@deckforge/doc-model';

type DistributiveOmit<T, K extends keyof any> = T extends any ? Omit<T, K> : never;
export type NewSlideElement = DistributiveOmit<SlideElement, 'id' | 'z'> & { id?: string; z?: string };

export interface CreateElementArgs {
  slideId: string;
  element: NewSlideElement;
}

export const createElementCommand: Command<CreateElementArgs> = (ctx, args) => {
  const slidesMap = ctx.doc.getMap<Y.Map<any>>('slides');
  const slideMap = slidesMap.get(args.slideId);
  if (!slideMap) return;

  const elementsMap = slideMap.get('elements') as Y.Map<SlideElement>;
  if (!elementsMap) return;

  // Find max z-index currently on slide
  let maxZ: string | null = null;
  elementsMap.forEach((el) => {
    if (!maxZ || el.z > maxZ) {
      maxZ = el.z;
    }
  });

  const nextZ = args.element.z ?? getFractionalIndexBetween(maxZ, null);
  const elId = args.element.id ?? 'el-' + Math.random().toString(36).substring(2, 9);

  const fullElement: SlideElement = {
    ...args.element,
    id: elId,
    z: nextZ
  } as SlideElement;

  elementsMap.set(elId, fullElement);
};

export interface UpdateElementTransformArgs {
  slideId: string;
  elementId: string;
  patch: Partial<Pick<SlideElement, 'x' | 'y' | 'w' | 'h' | 'rotation' | 'flipX' | 'flipY'>>;
}

export const updateElementTransformCommand: Command<UpdateElementTransformArgs> = (ctx, args) => {
  const slidesMap = ctx.doc.getMap<Y.Map<any>>('slides');
  const slideMap = slidesMap.get(args.slideId);
  if (!slideMap) return;

  const elementsMap = slideMap.get('elements') as Y.Map<SlideElement>;
  if (!elementsMap) return;

  const current = elementsMap.get(args.elementId);
  if (!current) return;

  elementsMap.set(args.elementId, {
    ...current,
    ...args.patch
  } as SlideElement);
};

export interface UpdateElementStyleArgs {
  slideId: string;
  elementId: string;
  patch: Record<string, any>;
}

export const updateElementStyleCommand: Command<UpdateElementStyleArgs> = (ctx, args) => {
  const slidesMap = ctx.doc.getMap<Y.Map<any>>('slides');
  const slideMap = slidesMap.get(args.slideId);
  if (!slideMap) return;

  const elementsMap = slideMap.get('elements') as Y.Map<SlideElement>;
  if (!elementsMap) return;

  const current = elementsMap.get(args.elementId);
  if (!current) return;

  elementsMap.set(args.elementId, {
    ...current,
    ...args.patch
  } as SlideElement);
};

export interface DeleteElementArgs {
  slideId: string;
  elementId: string;
}

export const deleteElementCommand: Command<DeleteElementArgs> = (ctx, args) => {
  const slidesMap = ctx.doc.getMap<Y.Map<any>>('slides');
  const slideMap = slidesMap.get(args.slideId);
  if (!slideMap) return;

  const elementsMap = slideMap.get('elements') as Y.Map<SlideElement>;
  if (!elementsMap) return;

  elementsMap.delete(args.elementId);
};

export interface ReorderElementZArgs {
  slideId: string;
  elementId: string;
  direction: 'front' | 'back';
}

export const reorderElementZCommand: Command<ReorderElementZArgs> = (ctx, args) => {
  const slidesMap = ctx.doc.getMap<Y.Map<any>>('slides');
  const slideMap = slidesMap.get(args.slideId);
  if (!slideMap) return;

  const elementsMap = slideMap.get('elements') as Y.Map<SlideElement>;
  if (!elementsMap) return;

  const target = elementsMap.get(args.elementId);
  if (!target) return;

  const allElements: SlideElement[] = [];
  elementsMap.forEach((el) => allElements.push(el));
  allElements.sort((a, b) => a.z.localeCompare(b.z));

  if (allElements.length <= 1) return;

  if (args.direction === 'front') {
    const highest = allElements[allElements.length - 1]!;
    if (highest.id === args.elementId) return; // already in front
    const newZ = getFractionalIndexBetween(highest.z, null);
    elementsMap.set(args.elementId, { ...target, z: newZ });
  } else {
    const lowest = allElements[0]!;
    if (lowest.id === args.elementId) return; // already in back
    const newZ = getFractionalIndexBetween(null, lowest.z);
    elementsMap.set(args.elementId, { ...target, z: newZ });
  }
};
