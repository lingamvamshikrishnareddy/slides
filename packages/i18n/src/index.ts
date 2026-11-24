import { en } from './catalogs/en.js';

export type TranslationKey = keyof typeof en.editor;

export function t(key: TranslationKey): string {
  return en.editor[key] ?? key;
}

export * from './catalogs/en.js';
