import React from 'react';
import type { Deck } from '@deckforge/doc-model';
import { SlideRenderer } from '@deckforge/renderer';
import { CommandManager, createSlideCommand, duplicateSlideCommand, deleteSlideCommand, reorderSlideCommand } from '@deckforge/commands';
import { useEditorUIStore } from '../../state/editorStore.js';
import { Plus, Copy, Trash2, ChevronUp, ChevronDown } from 'lucide-react';

export interface FilmstripProps {
  deck: Deck;
  commandManager: CommandManager;
}

export const Filmstrip: React.FC<FilmstripProps> = ({ deck, commandManager }) => {
  const { selectedSlideId, setSelectedSlideId } = useEditorUIStore();

  const handleAddSlide = () => {
    const currentIndex = selectedSlideId ? deck.slideOrder.indexOf(selectedSlideId) : deck.slideOrder.length - 1;
    commandManager.execute(createSlideCommand, { afterIndex: currentIndex });
  };

  const handleDuplicateSlide = (slideId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    commandManager.execute(duplicateSlideCommand, { slideId });
  };

  const handleDeleteSlide = (slideId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (deck.slideOrder.length <= 1) return;
    const currentIndex = deck.slideOrder.indexOf(slideId);
    commandManager.execute(deleteSlideCommand, { slideId });
    if (selectedSlideId === slideId) {
      const nextIndex = Math.max(0, currentIndex - 1);
      const remaining = deck.slideOrder.filter((id) => id !== slideId);
      if (remaining[nextIndex]) {
        setSelectedSlideId(remaining[nextIndex]!);
      }
    }
  };

  const handleMoveSlide = (fromIndex: number, direction: 'up' | 'down', e: React.MouseEvent) => {
    e.stopPropagation();
    const toIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1;
    commandManager.execute(reorderSlideCommand, { fromIndex, toIndex });
  };

  return (
    <aside
      aria-label="Slide filmstrip"
      className="w-60 bg-slate-50 border-r border-slate-200 flex flex-col h-full select-none"
    >
      <div className="p-3 border-b border-slate-200/80 flex items-center justify-between bg-white">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          Slides ({deck.slideOrder.length})
        </span>
        <button
          onClick={handleAddSlide}
          title="New Slide"
          className="flex items-center gap-1 text-xs bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1 rounded font-medium shadow-sm transition cursor-pointer"
        >
          <Plus size={14} /> New Slide
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {deck.slideOrder.map((slideId, index) => {
          const slide = deck.slides[slideId];
          if (!slide) return null;
          const isSelected = slideId === selectedSlideId;

          return (
            <div
              key={slideId}
              onClick={() => setSelectedSlideId(slideId)}
              className={`group relative rounded-lg border-2 p-1.5 transition cursor-pointer shadow-sm ${
                isSelected
                  ? 'border-blue-600 bg-blue-50/40 ring-2 ring-blue-100'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-500 mb-1 px-0.5">
                <span className="font-semibold text-slate-600">{index + 1}</span>
                <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 transition">
                  {index > 0 && (
                    <button
                      onClick={(e) => handleMoveSlide(index, 'up', e)}
                      title="Move Up"
                      className="p-1 hover:bg-slate-100 rounded text-slate-600 cursor-pointer"
                    >
                      <ChevronUp size={12} />
                    </button>
                  )}
                  {index < deck.slideOrder.length - 1 && (
                    <button
                      onClick={(e) => handleMoveSlide(index, 'down', e)}
                      title="Move Down"
                      className="p-1 hover:bg-slate-100 rounded text-slate-600 cursor-pointer"
                    >
                      <ChevronDown size={12} />
                    </button>
                  )}
                  <button
                    onClick={(e) => handleDuplicateSlide(slideId, e)}
                    title="Duplicate Slide"
                    className="p-1 hover:bg-slate-100 rounded text-slate-600 cursor-pointer"
                  >
                    <Copy size={12} />
                  </button>
                  {deck.slideOrder.length > 1 && (
                    <button
                      onClick={(e) => handleDeleteSlide(slideId, e)}
                      title="Delete Slide"
                      className="p-1 hover:bg-red-50 rounded text-red-600 cursor-pointer"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>

              {/* Thumbnail Container (16:9 ratio, width 212px, scale = 212 / 960) */}
              <div
                className="w-full relative overflow-hidden rounded border border-slate-200/80 bg-white shadow-inner"
                style={{ height: '119px' }}
              >
                <SlideRenderer slide={slide} mode="thumb" scale={212 / 960} />
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
