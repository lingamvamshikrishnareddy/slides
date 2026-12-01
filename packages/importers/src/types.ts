import { z } from 'zod';
import { Deck } from '@deckforge/doc-model';

export const ImportWarningSchema = z.object({
  slideIndex: z.number().int().nonnegative(),
  code: z.enum([
    'UNSUPPORTED_ELEMENT',
    'MISSING_MEDIA',
    'MISSING_SLIDE_TARGET',
    'PARTIAL_STYLE'
  ]),
  message: z.string()
});

export type ImportWarning = z.infer<typeof ImportWarningSchema>;

export const PptxImportOptionsSchema = z.object({
  titleOverride: z.string().optional(),
  targetWidth: z.number().positive().default(960),
  targetHeight: z.number().positive().default(540)
});

export type PptxImportOptions = z.input<typeof PptxImportOptionsSchema>;

export interface PptxImportResult {
  deck: Deck;
  warnings: ImportWarning[];
}
