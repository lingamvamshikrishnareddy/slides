import * as Y from 'yjs';
import { Deck, DeckSchema, Slide, SlideElement } from '../schema/index.js';
import { getFractionalIndexBetween } from './fractional.js';

export const DEFAULT_THEME = {
  id: 'default-light',
  name: 'Default Light',
  colors: {
    background: '#ffffff',
    text: '#0f172a',
    primary: '#2563eb',
    secondary: '#64748b',
    accent: '#38bdf8'
  },
  fonts: {
    heading: 'Inter',
    body: 'Inter'
  }
};

export function createInitialDeck(title = 'Untitled presentation'): Deck {
  const slideId = 'slide-' + Math.random().toString(36).substring(2, 9);
  const titleElemId = 'el-' + Math.random().toString(36).substring(2, 9);
  const subtitleElemId = 'el-' + Math.random().toString(36).substring(2, 9);

  const z1 = getFractionalIndexBetween(null, null);
  const z2 = getFractionalIndexBetween(z1, null);

  const initialSlide: Slide = {
    id: slideId,
    name: 'Slide 1',
    background: '#ffffff',
    elements: {
      [titleElemId]: {
        id: titleElemId,
        type: 'text',
        name: 'Title',
        x: 80,
        y: 160,
        w: 800,
        h: 90,
        rotation: 0,
        flipX: false,
        flipY: false,
        opacity: 1,
        locked: false,
        hidden: false,
        z: z1,
        content: 'Welcome to Deckforge',
        fontSize: 48,
        fontFamily: 'Inter',
        color: '#0f172a',
        bold: true,
        italic: false,
        underline: false,
        strikethrough: false,
        align: 'center',
        verticalAlign: 'middle'
      },
      [subtitleElemId]: {
        id: subtitleElemId,
        type: 'text',
        name: 'Subtitle',
        x: 120,
        y: 270,
        w: 720,
        h: 50,
        rotation: 0,
        flipX: false,
        flipY: false,
        opacity: 1,
        locked: false,
        hidden: false,
        z: z2,
        content: 'Professional presentation editor built on web standards',
        fontSize: 22,
        fontFamily: 'Inter',
        color: '#475569',
        bold: false,
        italic: false,
        underline: false,
        strikethrough: false,
        align: 'center',
        verticalAlign: 'middle'
      }
    },
    notes: '',
    hidden: false,
    transition: 'none',
    transitionDuration: 0.5
  };

  return {
    schemaVersion: 1,
    id: 'deck-' + Math.random().toString(36).substring(2, 9),
    title,
    width: 960,
    height: 540,
    slideOrder: [slideId],
    slides: {
      [slideId]: initialSlide
    },
    theme: DEFAULT_THEME
  };
}

export function deckJsonToYDoc(deck: Deck, yDoc = new Y.Doc()): Y.Doc {
  yDoc.transact(() => {
    const metaMap = yDoc.getMap('deck');
    metaMap.set('schemaVersion', deck.schemaVersion);
    metaMap.set('id', deck.id);
    metaMap.set('title', deck.title);
    metaMap.set('width', deck.width);
    metaMap.set('height', deck.height);
    metaMap.set('theme', deck.theme);

    const slideOrderArray = yDoc.getArray<string>('slideOrder');
    slideOrderArray.delete(0, slideOrderArray.length);
    slideOrderArray.push(deck.slideOrder);

    const slidesMap = yDoc.getMap<Y.Map<any>>('slides');
    slidesMap.clear();

    for (const [slideId, slide] of Object.entries(deck.slides)) {
      const slideMap = new Y.Map<any>();
      slideMap.set('id', slide.id);
      slideMap.set('name', slide.name);
      slideMap.set('background', slide.background);
      slideMap.set('notes', slide.notes);
      slideMap.set('hidden', slide.hidden);
      slideMap.set('transition', slide.transition);
      slideMap.set('transitionDuration', slide.transitionDuration);

      const elementsMap = new Y.Map<any>();
      for (const [elId, el] of Object.entries(slide.elements)) {
        elementsMap.set(elId, el);
      }
      slideMap.set('elements', elementsMap);
      slidesMap.set(slideId, slideMap);
    }
  }, 'init');

  return yDoc;
}

export function yDocToDeckJson(yDoc: Y.Doc): Deck {
  const metaMap = yDoc.getMap('deck');
  const slideOrderArray = yDoc.getArray<string>('slideOrder');
  const slidesMap = yDoc.getMap<Y.Map<any>>('slides');

  const slides: Record<string, Slide> = {};
  slidesMap.forEach((slideMap, slideId) => {
    const elementsMap = slideMap.get('elements') as Y.Map<SlideElement>;
    const elements: Record<string, SlideElement> = {};
    if (elementsMap) {
      elementsMap.forEach((el, elId) => {
        elements[elId] = el;
      });
    }

    slides[slideId] = {
      id: slideMap.get('id') ?? slideId,
      name: slideMap.get('name') ?? 'Slide',
      background: slideMap.get('background') ?? '#ffffff',
      notes: slideMap.get('notes') ?? '',
      hidden: slideMap.get('hidden') ?? false,
      transition: slideMap.get('transition') ?? 'none',
      transitionDuration: slideMap.get('transitionDuration') ?? 0.5,
      elements
    };
  });

  const parsed = DeckSchema.parse({
    schemaVersion: metaMap.get('schemaVersion') ?? 1,
    id: metaMap.get('id') ?? 'deck-default',
    title: metaMap.get('title') ?? 'Untitled presentation',
    width: metaMap.get('width') ?? 960,
    height: metaMap.get('height') ?? 540,
    slideOrder: slideOrderArray.toArray(),
    slides,
    theme: metaMap.get('theme') ?? DEFAULT_THEME
  });

  return parsed;
}
