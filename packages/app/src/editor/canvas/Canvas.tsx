import React, { useRef, useEffect, useCallback } from 'react';
import type { Deck } from '@deckforge/doc-model';
import { CommandManager, deleteElementCommand, updateElementTransformCommand, createElementCommand } from '@deckforge/commands';
import { SlideRenderer } from '@deckforge/renderer';
import { OverlayLayer } from '../overlay/OverlayLayer.js';
import { useEditorUIStore } from '../../state/editorStore.js';

export interface CanvasProps {
  deck: Deck;
  commandManager: CommandManager;
}

export const Canvas: React.FC<CanvasProps> = ({ deck, commandManager }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    selectedSlideId,
    selectedElementIds,
    setSelectedElementIds,
    clearSelection,
    zoom,
    setZoom,
    copiedElements,
    setCopiedElements
  } = useEditorUIStore();

  const currentSlide = selectedSlideId ? deck.slides[selectedSlideId] : undefined;

  // Calculate auto-fit zoom based on container dimensions
  const handleAutoFit = useCallback(() => {
    if (!containerRef.current) return;
    const padding = 64;
    const w = containerRef.current.clientWidth - padding * 2;
    const h = containerRef.current.clientHeight - padding * 2;
    if (w <= 0 || h <= 0) return;
    const fitScale = Math.min(w / 960, h / 540);
    setZoom(Math.min(Math.max(Math.round(fitScale * 100) / 100, 0.2), 1.5));
  }, [setZoom]);

  // Initial fit on mount
  useEffect(() => {
    handleAutoFit();
    window.addEventListener('resize', handleAutoFit);
    return () => window.removeEventListener('resize', handleAutoFit);
  }, [handleAutoFit]);

  // Keyboard navigation, deletion, nudging, clipboard, and undo/redo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept when user is typing in textarea or input
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      // Escape -> Deselect
      if (e.key === 'Escape') {
        clearSelection();
        return;
      }

      // Select All (Ctrl+A / Cmd+A)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && currentSlide) {
        e.preventDefault();
        const allIds = Object.keys(currentSlide.elements);
        setSelectedElementIds(allIds);
        return;
      }

      // Copy (Ctrl+C / Cmd+C)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && selectedElementIds.length > 0 && currentSlide) {
        e.preventDefault();
        const toCopy = selectedElementIds
          .map((id) => currentSlide.elements[id])
          .filter(Boolean);
        setCopiedElements(toCopy);
        return;
      }

      // Cut (Ctrl+X / Cmd+X)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x' && selectedElementIds.length > 0 && currentSlide) {
        e.preventDefault();
        const toCut = selectedElementIds
          .map((id) => currentSlide.elements[id])
          .filter(Boolean);
        setCopiedElements(toCut);
        for (const elId of selectedElementIds) {
          commandManager.execute(deleteElementCommand, {
            slideId: currentSlide.id,
            elementId: elId
          });
        }
        clearSelection();
        return;
      }

      // Paste (Ctrl+V / Cmd+V)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && copiedElements.length > 0 && currentSlide) {
        e.preventDefault();
        const newSelected: string[] = [];
        for (const el of copiedElements) {
          const newId = 'el-' + Math.random().toString(36).substring(2, 9);
          commandManager.execute(createElementCommand, {
            slideId: currentSlide.id,
            element: {
              ...el,
              id: newId,
              x: el.x + 20,
              y: el.y + 20
            }
          });
          newSelected.push(newId);
        }
        setSelectedElementIds(newSelected);
        return;
      }

      // Undo (Ctrl+Z / Cmd+Z)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          commandManager.redo();
        } else {
          commandManager.undo();
        }
        return;
      }

      // Redo (Ctrl+Y / Cmd+Y)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        commandManager.redo();
        return;
      }

      // Duplicate element (Ctrl+D)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectedElementIds.length > 0 && currentSlide) {
        e.preventDefault();
        const newSelected: string[] = [];
        for (const elId of selectedElementIds) {
          const el = currentSlide.elements[elId];
          if (el) {
            const newId = 'el-' + Math.random().toString(36).substring(2, 9);
            commandManager.execute(createElementCommand, {
              slideId: currentSlide.id,
              element: {
                ...el,
                id: newId,
                x: el.x + 20,
                y: el.y + 20
              }
            });
            newSelected.push(newId);
          }
        }
        setSelectedElementIds(newSelected);
        return;
      }

      // Delete selected element
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElementIds.length > 0 && currentSlide) {
        e.preventDefault();
        for (const elId of selectedElementIds) {
          commandManager.execute(deleteElementCommand, {
            slideId: currentSlide.id,
            elementId: elId
          });
        }
        clearSelection();
        return;
      }

      // Arrow key nudging
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && selectedElementIds.length > 0 && currentSlide) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;

        for (const elId of selectedElementIds) {
          const el = currentSlide.elements[elId];
          if (el && !el.locked) {
            commandManager.execute(updateElementTransformCommand, {
              slideId: currentSlide.id,
              elementId: elId,
              patch: { x: el.x + dx, y: el.y + dy }
            });
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commandManager, currentSlide, selectedElementIds, copiedElements, clearSelection, setSelectedElementIds, setCopiedElements]);

  // Mouse wheel zoom (Ctrl+Wheel)
  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.05 : -0.05;
      setZoom(zoom + delta);
    }
  };

  if (!currentSlide) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-200 text-slate-500 font-medium">
        No slide selected
      </div>
    );
  }

  return (
    <main
      ref={containerRef}
      aria-label="Slide canvas"
      tabIndex={0}
      onWheel={handleWheel}
      onClick={(e) => {
        if (e.target === containerRef.current) {
          clearSelection();
        }
      }}
      className="flex-1 overflow-auto bg-slate-200/90 flex items-center justify-center p-8 relative focus:outline-none select-none"
    >
      <div
        className="relative select-none"
        style={{
          width: `${960 * zoom}px`,
          height: `${540 * zoom}px`,
          boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.25), 0 0 0 1px rgba(15, 23, 42, 0.08)'
        }}
      >
        {/* The 960x540 Stage Container, perfectly scaled for both Renderer and Overlay */}
        <div
          style={{
            width: '960px',
            height: '540px',
            transform: `scale(${zoom})`,
            transformOrigin: 'top left',
            position: 'relative',
            overflow: 'hidden'
          }}
        >
          <SlideRenderer slide={currentSlide} mode="edit" scale={1} />
          <OverlayLayer slide={currentSlide} commandManager={commandManager} stageScale={zoom} />
        </div>
      </div>
    </main>
  );
};
