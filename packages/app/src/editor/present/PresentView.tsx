import React, { useEffect, useState } from 'react';
import type { Deck } from '@deckforge/doc-model';
import { SlideRenderer } from '@deckforge/renderer';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface PresentViewProps {
  deck: Deck;
  initialSlideId?: string;
  onExit: () => void;
}

export const PresentView: React.FC<PresentViewProps> = ({
  deck,
  initialSlideId,
  onExit
}) => {
  const [currentIndex, setCurrentIndex] = useState(() => {
    if (initialSlideId) {
      const idx = deck.slideOrder.indexOf(initialSlideId);
      return idx >= 0 ? idx : 0;
    }
    return 0;
  });

  const [scale, setScale] = useState(1);

  // Resize handler for responsive full-screen scale
  useEffect(() => {
    const updateScale = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const s = Math.min(w / 960, h / 540) * 0.95;
      setScale(s);
    };

    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onExit();
      } else if (e.key === 'ArrowRight' || e.key === 'Space' || e.key === 'PageDown') {
        e.preventDefault();
        setCurrentIndex((i) => Math.min(i + 1, deck.slideOrder.length - 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setCurrentIndex((i) => Math.max(i - 1, 0));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [deck.slideOrder.length, onExit]);

  const currentSlideId = deck.slideOrder[currentIndex];
  const currentSlide = currentSlideId ? deck.slides[currentSlideId] : undefined;

  if (!currentSlide) return null;

  return (
    <div
      role="dialog"
      aria-label="Presentation mode"
      className="fixed inset-0 z-[9999] bg-black flex items-center justify-center select-none overflow-hidden"
    >
      {/* Slide Presentation Canvas */}
      <div
        className="relative shadow-2xl transition-transform duration-100"
        style={{
          width: `${960 * scale}px`,
          height: `${540 * scale}px`
        }}
      >
        <SlideRenderer slide={currentSlide} mode="present" scale={scale} />
      </div>

      {/* Floating Control Bar */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white backdrop-blur border border-slate-700/60 rounded-full px-4 py-2 flex items-center gap-4 shadow-xl opacity-20 hover:opacity-100 transition-opacity">
        <button
          onClick={() => setCurrentIndex((i) => Math.max(i - 1, 0))}
          disabled={currentIndex === 0}
          title="Previous slide (Left Arrow)"
          className="p-1.5 hover:bg-slate-800 rounded-full disabled:opacity-30 cursor-pointer"
        >
          <ChevronLeft size={18} />
        </button>

        <span className="text-xs font-mono font-medium text-slate-300">
          {currentIndex + 1} / {deck.slideOrder.length}
        </span>

        <button
          onClick={() => setCurrentIndex((i) => Math.min(i + 1, deck.slideOrder.length - 1))}
          disabled={currentIndex === deck.slideOrder.length - 1}
          title="Next slide (Right Arrow)"
          className="p-1.5 hover:bg-slate-800 rounded-full disabled:opacity-30 cursor-pointer"
        >
          <ChevronRight size={18} />
        </button>

        <div className="w-px h-4 bg-slate-700" />

        <button
          onClick={onExit}
          title="Exit Presentation (Esc)"
          className="p-1.5 hover:bg-red-500/20 text-slate-300 hover:text-red-400 rounded-full cursor-pointer transition-colors"
        >
          <X size={18} />
        </button>
      </div>
    </div>
  );
};
