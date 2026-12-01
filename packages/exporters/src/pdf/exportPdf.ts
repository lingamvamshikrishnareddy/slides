import { jsPDF } from 'jspdf';
import { PdfExportOptions, PdfExportOptionsSchema } from '../types.js';

export interface RenderedSlideImage {
  dataUrl: string;
}

/**
 * Generates a multi-page PDF matching exact slide dimensions (e.g., 960 x 540 pt)
 * from pre-rendered slide PNG/JPEG data URLs produced by SlideRenderer.
 */
export async function exportSlidesToPdf(
  slides: RenderedSlideImage[],
  widthPt: number,
  heightPt: number,
  rawOptions: PdfExportOptions = {}
): Promise<Uint8Array> {
  const opts = PdfExportOptionsSchema.parse(rawOptions);
  const orientation: 'landscape' | 'portrait' = widthPt >= heightPt ? 'landscape' : 'portrait';

  const doc = new jsPDF({
    orientation,
    unit: 'pt',
    format: [widthPt, heightPt],
    compress: true
  });

  if (slides.length === 0) {
    return new Uint8Array(doc.output('arraybuffer'));
  }

  for (let i = 0; i < slides.length; i++) {
    if (i > 0) {
      doc.addPage([widthPt, heightPt], orientation);
    }
    const slide = slides[i]!;
    doc.addImage(
      slide.dataUrl,
      opts.imageFormat,
      0,
      0,
      widthPt,
      heightPt,
      undefined,
      'FAST'
    );
  }

  return new Uint8Array(doc.output('arraybuffer'));
}
