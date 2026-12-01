import type { Deck } from '@deckforge/doc-model';
import type * as Y from 'yjs';
import type { PlatformAdapter } from '@deckforge/platform';
import {
  dataUrlToUint8Array,
  exportDeckToPptx,
  exportDeckZip,
  exportSlidesToPdf,
  exportSlidesToPngZip
} from '@deckforge/exporters';
import { importDeckZip, importPptxToDeck } from '@deckforge/importers';
import { captureDeckSlidesToPngDataUrls } from './captureSlides.js';

export function sanitizeFilename(title: string): string {
  const cleaned = title.trim().replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  return cleaned || 'presentation';
}

export interface ActionFeedback {
  kind: 'success' | 'warning' | 'error';
  message: string;
}

export async function runExportPptx(
  deck: Deck,
  platform: PlatformAdapter,
  onProgress?: (current: number, total: number) => void
): Promise<ActionFeedback> {
  const { data, warnings } = await exportDeckToPptx(deck, {
    compression: true,
    fetchImages: true,
    onProgress
  });
  const filename = `${sanitizeFilename(deck.title)}.pptx`;
  const saved = await platform.saveFile(
    filename,
    data,
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  );
  if (!saved) {
    return { kind: 'error', message: 'Failed to save PowerPoint (.pptx) file.' };
  }
  if (warnings.length > 0) {
    return {
      kind: 'warning',
      message: `Exported ${filename} (${deck.slideOrder.length} slides) with ${warnings.length} note(s): ${warnings[0]!.message}`
    };
  }
  return {
    kind: 'success',
    message: `Downloaded ${filename} (${deck.slideOrder.length} slides).`
  };
}

export async function runExportPdf(
  deck: Deck,
  platform: PlatformAdapter,
  onProgress?: (current: number, total: number) => void
): Promise<ActionFeedback> {
  const captured = await captureDeckSlidesToPngDataUrls(deck, {
    pixelRatio: 2,
    onProgress
  });
  const pdfBytes = await exportSlidesToPdf(
    captured.map((s) => ({ dataUrl: s.dataUrl })),
    deck.width,
    deck.height
  );
  const filename = `${sanitizeFilename(deck.title)}.pdf`;
  const saved = await platform.saveFile(filename, pdfBytes, 'application/pdf');
  if (!saved) {
    return { kind: 'error', message: 'Failed to save PDF (.pdf) file.' };
  }
  return {
    kind: 'success',
    message: `Downloaded ${filename} (${captured.length} pages).`
  };
}

export async function runExportPngZip(
  deck: Deck,
  platform: PlatformAdapter,
  onProgress?: (current: number, total: number) => void
): Promise<ActionFeedback> {
  const captured = await captureDeckSlidesToPngDataUrls(deck, {
    pixelRatio: 2,
    onProgress
  });
  const zipBytes = await exportSlidesToPngZip(
    captured.map((s) => ({
      index: s.index,
      pngData: dataUrlToUint8Array(s.dataUrl)
    }))
  );
  const filename = `${sanitizeFilename(deck.title)}-images.zip`;
  const saved = await platform.saveFile(filename, zipBytes, 'application/zip');
  if (!saved) {
    return { kind: 'error', message: 'Failed to save PNG archive (.zip).' };
  }
  return {
    kind: 'success',
    message: `Exported ${captured.length} slide PNGs in ${filename}.`
  };
}

export async function runSaveDeckProject(
  deck: Deck,
  yDoc: Y.Doc,
  platform: PlatformAdapter
): Promise<ActionFeedback> {
  const zipData = await exportDeckZip(deck, yDoc);
  const filename = `${sanitizeFilename(deck.title)}.deck`;
  const saved = await platform.saveFile(filename, zipData, 'application/zip');
  if (!saved) {
    return { kind: 'error', message: 'Failed to save .deck project.' };
  }
  return { kind: 'success', message: `Saved ${filename}.` };
}

export async function runImportPptx(
  platform: PlatformAdapter
): Promise<{ deck?: Deck; feedback?: ActionFeedback }> {
  const file = await platform.openFile('.pptx');
  if (!file) return {};
  const titleOverride = file.name.replace(/\.pptx$/i, '');
  const { deck, warnings } = await importPptxToDeck(file.data, { titleOverride });
  const feedback: ActionFeedback =
    warnings.length > 0
      ? {
          kind: 'warning',
          message: `Imported "${file.name}" (${deck.slideOrder.length} slides) with ${warnings.length} compatibility note(s).`
        }
      : {
          kind: 'success',
          message: `Imported "${file.name}" (${deck.slideOrder.length} slides).`
        };
  return { deck, feedback };
}

export async function runOpenDeck(
  platform: PlatformAdapter
): Promise<{ deck?: Deck; feedback?: ActionFeedback }> {
  const file = await platform.openFile('.deck');
  if (!file) return {};
  const { deck } = await importDeckZip(file.data);
  return {
    deck,
    feedback: { kind: 'success', message: `Opened "${file.name}".` }
  };
}
