import { z } from 'zod';

export const ExportWarningSchema = z.object({
  slideIndex: z.number().int().nonnegative(),
  slideId: z.string(),
  elementId: z.string().optional(),
  code: z.enum([
    'IMAGE_FETCH_FAILED',
    'IMAGE_UNSUPPORTED_FORMAT',
    'MEDIA_NOT_EMBEDDED',
    'EMPTY_SLIDE',
    'FALLBACK_APPLIED'
  ]),
  message: z.string()
});

export type ExportWarning = z.infer<typeof ExportWarningSchema>;

export const PptxExportOptionsSchema = z.object({
  compression: z.boolean().default(true),
  fetchImages: z.boolean().default(true),
  imageTimeoutMs: z.number().int().positive().default(4000),
  author: z.string().default('Deckforge'),
  company: z.string().default('Deckforge'),
  subject: z.string().optional()
});

export type PptxExportOptions = z.input<typeof PptxExportOptionsSchema> & {
  onProgress?: (current: number, total: number) => void;
};

export interface PptxExportResult {
  data: Uint8Array;
  warnings: ExportWarning[];
}

export const PdfExportOptionsSchema = z.object({
  pixelRatio: z.number().positive().max(4).default(2),
  imageFormat: z.enum(['PNG', 'JPEG']).default('PNG'),
  jpegQuality: z.number().min(0.1).max(1).default(0.92)
});

export type PdfExportOptions = z.input<typeof PdfExportOptionsSchema>;

export const PngZipExportOptionsSchema = z.object({
  pixelRatio: z.number().positive().max(4).default(2),
  filePrefix: z.string().default('slide')
});

export type PngZipExportOptions = z.input<typeof PngZipExportOptionsSchema>;
