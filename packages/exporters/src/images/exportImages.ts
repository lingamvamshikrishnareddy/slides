import JSZip from 'jszip';
import { toPng } from 'html-to-image';
import { PngZipExportOptions, PngZipExportOptionsSchema } from '../types.js';

export interface SlidePngEntry {
  index: number;
  pngData: Uint8Array;
}

export function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Captures a DOM element (mounted SlideRenderer in export mode) to a PNG Data URL.
 */
export async function captureDomSlideToPngDataUrl(
  node: HTMLElement,
  options: { pixelRatio?: number; backgroundColor?: string } = {}
): Promise<string> {
  return await toPng(node, {
    pixelRatio: options.pixelRatio ?? 2,
    backgroundColor: options.backgroundColor,
    cacheBust: true
  });
}

/**
 * Packages captured slide PNG binaries into a zip archive (`slide-01.png`, `slide-02.png`, ...).
 */
export async function exportSlidesToPngZip(
  entries: SlidePngEntry[],
  rawOptions: PngZipExportOptions = {}
): Promise<Uint8Array> {
  const opts = PngZipExportOptionsSchema.parse(rawOptions);
  const zip = new JSZip();
  const padWidth = Math.max(2, String(entries.length).length);

  for (const entry of entries) {
    const num = String(entry.index + 1).padStart(padWidth, '0');
    zip.file(`${opts.filePrefix}-${num}.png`, entry.pngData);
  }

  return await zip.generateAsync({ type: 'uint8array' });
}
