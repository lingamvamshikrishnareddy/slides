import React, { useRef, useEffect, useCallback } from 'react';
import type { Deck } from '@deckforge/doc-model';
import {
  CommandManager,
  deleteElementCommand,
  updateElementTransformCommand,
  createElementCommand,
  updateElementStyleCommand,
  reorderElementZCommand,
  createSlideCommand
} from '@deckforge/commands';
import { SlideRenderer } from '@deckforge/renderer';
import { OverlayLayer } from '../overlay/OverlayLayer.js';
import { useEditorUIStore } from '../../state/editorStore.js';
import { ChevronUp, ChevronDown, FileText } from 'lucide-react';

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
    setCopiedElements,
    showNotesPane,
    toggleNotesPane,
    setIsPresenting
  } = useEditorUIStore();

  const currentSlide = selectedSlideId ? deck.slides[selectedSlideId] : undefined;

  // Calculate auto-fit zoom based on container dimensions
  const handleAutoFit = useCallback(() => {
    if (!containerRef.current) return;
    const padding = 64;
    const notesHeight = showNotesPane ? 140 : 0;
    const w = containerRef.current.clientWidth - padding * 2;
    const h = containerRef.current.clientHeight - padding * 2 - notesHeight;
    if (w <= 0 || h <= 0) return;
    const fitScale = Math.min(w / 960, h / 540);
    setZoom(Math.min(Math.max(Math.round(fitScale * 100) / 100, 0.2), 1.5));
  }, [setZoom, showNotesPane]);

  // Initial fit on mount and when notes pane toggles
  useEffect(() => {
    handleAutoFit();
    window.addEventListener('resize', handleAutoFit);
    return () => window.removeEventListener('resize', handleAutoFit);
  }, [handleAutoFit]);

  // Comprehensive PowerPoint-class Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept when user is typing in textarea or input
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      const isCtrlOrCmd = e.ctrlKey || e.metaKey;

      // 1. Presentation Mode (F5 / Shift+F5)
      if (e.key === 'F5') {
        e.preventDefault();
        setIsPresenting(true);
        return;
      }

      // 2. Escape -> Deselect
      if (e.key === 'Escape') {
        clearSelection();
        return;
      }

      // 3. Undo (Ctrl+Z / Cmd+Z)
      if (isCtrlOrCmd && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        commandManager.undo();
        return;
      }

      // 4. Redo (Ctrl+Y / Cmd+Y or Ctrl+Shift+Z)
      if (
        (isCtrlOrCmd && e.key.toLowerCase() === 'y') ||
        (isCtrlOrCmd && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        e.preventDefault();
        commandManager.redo();
        return;
      }

      // 5. Select All (Ctrl+A / Cmd+A)
      if (isCtrlOrCmd && e.key.toLowerCase() === 'a' && currentSlide) {
        e.preventDefault();
        const allIds = Object.keys(currentSlide.elements);
        setSelectedElementIds(allIds);
        return;
      }

      // 6. Copy (Ctrl+C / Cmd+C)
      if (isCtrlOrCmd && e.key.toLowerCase() === 'c' && selectedElementIds.length > 0 && currentSlide) {
        e.preventDefault();
        const toCopy = selectedElementIds
          .map((id) => currentSlide.elements[id])
          .filter(Boolean);
        setCopiedElements(toCopy);
        return;
      }

      // 7. Cut (Ctrl+X / Cmd+X)
      if (isCtrlOrCmd && e.key.toLowerCase() === 'x' && selectedElementIds.length > 0 && currentSlide) {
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

      // 8. Paste (Ctrl+V / Cmd+V)
      if (isCtrlOrCmd && e.key.toLowerCase() === 'v' && copiedElements.length > 0 && currentSlide) {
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

      // 9. Duplicate element (Ctrl+D)
      if (isCtrlOrCmd && e.key.toLowerCase() === 'd' && selectedElementIds.length > 0 && currentSlide) {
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

      // 10. New Slide (Ctrl+M)
      if (isCtrlOrCmd && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        commandManager.execute(createSlideCommand, {});
        return;
      }

      // 11. Delete element (Delete / Backspace)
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

      // 12. Text Styling Shortcuts (Ctrl+B, Ctrl+I, Ctrl+U)
      if (isCtrlOrCmd && ['b', 'i', 'u'].includes(e.key.toLowerCase()) && currentSlide && selectedElementIds.length === 1) {
        const el = currentSlide.elements[selectedElementIds[0]!];
        if (el && el.type === 'text') {
          e.preventDefault();
          const patch: Record<string, any> = {};
          if (e.key.toLowerCase() === 'b') patch.bold = !el.bold;
          if (e.key.toLowerCase() === 'i') patch.italic = !el.italic;
          if (e.key.toLowerCase() === 'u') patch.underline = !el.underline;
          commandManager.execute(updateElementStyleCommand, {
            slideId: currentSlide.id,
            elementId: el.id,
            patch
          });
          return;
        }
      }

      // 13. Font Size Increase/Decrease (Ctrl+] / Ctrl+[)
      if (isCtrlOrCmd && ['[', ']'].includes(e.key) && currentSlide && selectedElementIds.length === 1) {
        const el = currentSlide.elements[selectedElementIds[0]!];
        if (el && el.type === 'text') {
          e.preventDefault();
          const delta = e.key === ']' ? 2 : -2;
          commandManager.execute(updateElementStyleCommand, {
            slideId: currentSlide.id,
            elementId: el.id,
            patch: { fontSize: Math.max(8, Math.min(144, el.fontSize + delta)) }
          });
          return;
        }
      }

      // 14. Bring to Front / Send to Back (Ctrl+Shift+] / Ctrl+Shift+[)
      if (isCtrlOrCmd && e.shiftKey && ['[', ']'].includes(e.key) && currentSlide && selectedElementIds.length === 1) {
        e.preventDefault();
        commandManager.execute(reorderElementZCommand, {
          slideId: currentSlide.id,
          elementId: selectedElementIds[0]!,
          direction: e.key === ']' ? 'front' : 'back'
        });
        return;
      }

      // 15. Tab / Shift+Tab cycling elements
      if (e.key === 'Tab' && currentSlide) {
        e.preventDefault();
        const allIds = Object.keys(currentSlide.elements);
        if (allIds.length === 0) return;
        const currentIdx = selectedElementIds.length === 1 ? allIds.indexOf(selectedElementIds[0]!) : -1;
        const nextIdx = e.shiftKey
          ? (currentIdx - 1 + allIds.length) % allIds.length
          : (currentIdx + 1) % allIds.length;
        setSelectedElementIds([allIds[nextIdx]!]);
        return;
      }

      // 16. Arrow key nudging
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
  }, [
    commandManager,
    currentSlide,
    selectedElementIds,
    copiedElements,
    clearSelection,
    setSelectedElementIds,
    setCopiedElements,
    setIsPresenting
  ]);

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
    <div className="flex-1 flex flex-col h-full overflow-hidden relative">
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
          {/* 960x540 Stage Container, identically scaled for both Renderer and Overlay */}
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

      {/* Speaker Notes Drawer */}
      <div className="border-t border-slate-200 bg-white flex flex-col z-40">
        <div className="h-7 px-4 flex items-center justify-between bg-slate-50 border-b border-slate-200/60 text-xs text-slate-600">
          <button
            onClick={toggleNotesPane}
            className="flex items-center gap-1.5 font-medium hover:text-slate-900 cursor-pointer"
          >
            <FileText size={13} className="text-slate-500" />
            <span>Speaker Notes</span>
            {showNotesPane ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
          <span className="text-[11px] text-slate-400">
            {currentSlide.notes ? `${currentSlide.notes.length} chars` : 'Click to add notes'}
          </span>
        </div>

        {showNotesPane && (
          <div className="h-28 p-2 bg-white">
            <textarea
              key={currentSlide.id}
              aria-label="Speaker notes"
              placeholder="Click to add speaker notes for this slide..."
              value={currentSlide.notes ?? ''}
              className="w-full h-full text-xs text-slate-700 resize-none border border-slate-200 rounded p-2 focus:outline-none focus:border-blue-500"
              onChange={(e) => {
                const value = e.target.value;
                commandManager.doc.transact(() => {
                  const slidesMap = commandManager.doc.getMap('slides');
                  const slideMap = slidesMap.get(currentSlide.id) as any;
                  if (slideMap) {
                    slideMap.set('notes', value);
                  }
                }, commandManager.origin);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
};
