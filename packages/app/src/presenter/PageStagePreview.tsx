import React from 'react';
import type { DocumentPage, LibraryDocument } from '@deckforge/ai';
import { SlideRenderer, STAGE_HEIGHT, STAGE_WIDTH, type RenderMode } from '@deckforge/renderer';

export interface PageStagePreviewProps {
  document: LibraryDocument;
  page: DocumentPage;
  width?: number;
  mode?: RenderMode;
  className?: string;
}

/**
 * Unified stage renderer for Module A & B: uses `<SlideRenderer>` for Deckforge/PPTX slides,
 * crisp high-DPI image frames for PDF/uploaded images, and clean document sheets for text/DOCX/MD.
 */
export const PageStagePreview: React.FC<PageStagePreviewProps> = ({
  document,
  page,
  width = 640,
  mode = 'present',
  className = ''
}) => {
  const scale = width / STAGE_WIDTH;
  const height = Math.round(STAGE_HEIGHT * scale);

  const slide =
    document.deck && page.slideId
      ? document.deck.slides[page.slideId]
      : document.deck && document.deck.slideOrder[page.pageNumber - 1]
      ? document.deck.slides[document.deck.slideOrder[page.pageNumber - 1]!]
      : undefined;

  if (slide && document.deck) {
    return (
      <div
        className={`relative overflow-hidden rounded-lg shadow-lg bg-white ${className}`}
        style={{ width: `${width}px`, height: `${height}px` }}
      >
        <SlideRenderer slide={slide} theme={document.deck.theme} mode={mode} scale={scale} />
      </div>
    );
  }

  if (page.imageDataUrl) {
    return (
      <div
        className={`relative overflow-hidden rounded-lg shadow-lg bg-white flex items-center justify-center ${className}`}
        style={{ width: `${width}px`, minHeight: `${Math.max(240, height)}px` }}
      >
        <img
          src={page.imageDataUrl}
          alt={page.title || `Page ${page.pageNumber}`}
          className="max-w-full max-h-full object-contain block"
        />
      </div>
    );
  }

  const lines = page.text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <div
      className={`relative overflow-y-auto rounded-lg shadow-lg bg-white text-slate-900 p-8 border border-slate-200 ${className}`}
      style={{ width: `${width}px`, minHeight: `${Math.max(300, height)}px` }}
    >
      <div className="border-b border-slate-200 pb-3 mb-4">
        <span className="text-[11px] uppercase tracking-wider font-semibold text-emerald-700">
          Page {page.pageNumber} of {document.pageCount}
        </span>
        <h3 className="text-xl font-bold text-slate-900 mt-1">{page.title}</h3>
      </div>
      <div className="space-y-2.5 text-sm leading-relaxed text-slate-700">
        {lines.map((line, i) => {
          const isHeading = line.startsWith('#');
          const clean = line.replace(/^#+\s*/, '');
          if (isHeading) {
            return (
              <h4 key={i} className="text-base font-semibold text-slate-900 pt-2">
                {clean}
              </h4>
            );
          }
          return <p key={i}>{clean}</p>;
        })}
      </div>
    </div>
  );
};
