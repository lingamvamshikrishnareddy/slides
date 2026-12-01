import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import type { Slide, SlideElement } from '@deckforge/doc-model';
import {
  CommandManager,
  updateElementTransformCommand,
  updateElementStyleCommand,
  deleteElementCommand,
  createElementCommand
} from '@deckforge/commands';
import { getHandlePositions, snapToStage, HandleType } from '@deckforge/geometry';
import { useEditorUIStore } from '../../state/editorStore.js';

export interface OverlayLayerProps {
  slide: Slide;
  commandManager: CommandManager;
  stageScale: number;
}

interface MarqueeRect {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}

export const OverlayLayer: React.FC<OverlayLayerProps> = ({
  slide,
  commandManager,
  stageScale
}) => {
  const {
    selectedElementIds,
    setSelectedElementIds,
    toggleElementSelection,
    clearSelection,
    activeTool,
    penColor,
    penWidth
  } = useEditorUIStore();

  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [textDraft, setTextDraft] = useState<string>('');
  const [editingTableId, setEditingTableId] = useState<string | null>(null);
  const [snapGuides, setSnapGuides] = useState<{ position: number; orientation: 'horizontal' | 'vertical' }[]>([]);
  const [liveTransform, setLiveTransform] = useState<{ id: string; patch: Partial<SlideElement> } | null>(null);
  const [marquee, setMarquee] = useState<MarqueeRect | null>(null);
  const [drawingPoints, setDrawingPoints] = useState<{ x: number; y: number }[] | null>(null);

  const editingTextRef = useRef<{
    slideId: string;
    elementId: string;
    committed: string;
    draft: string;
  } | null>(null);
  const textCommitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const commitTextEdit = useCallback(() => {
    if (textCommitTimerRef.current) {
      clearTimeout(textCommitTimerRef.current);
      textCommitTimerRef.current = null;
    }
    const active = editingTextRef.current;
    if (!active) return;
    if (active.draft !== active.committed) {
      commandManager.execute(updateElementStyleCommand, {
        slideId: active.slideId,
        elementId: active.elementId,
        patch: { content: active.draft }
      });
      active.committed = active.draft;
    }
  }, [commandManager]);

  const finishTextEdit = useCallback(() => {
    commitTextEdit();
    editingTextRef.current = null;
    setEditingTextId(null);
  }, [commitTextEdit]);

  // Flush pending inline text edits on slide change or unmount/unload
  useEffect(() => {
    window.addEventListener('beforeunload', commitTextEdit);
    return () => {
      window.removeEventListener('beforeunload', commitTextEdit);
      commitTextEdit();
      editingTextRef.current = null;
      setEditingTextId(null);
      setEditingTableId(null);
    };
  }, [slide.id, commitTextEdit]);

  // Dragging state
  const dragRef = useRef<{
    active: boolean;
    mode: 'move' | 'resize' | 'rotate';
    handleType?: HandleType;
    startX: number;
    startY: number;
    elementStart: { x: number; y: number; w: number; h: number; rotation: number };
    elementId: string;
    hasMoved: boolean;
  } | null>(null);

  // Sort elements by z key exactly matching SlideRenderer
  const sortedElements = useMemo(() => {
    return Object.values(slide.elements).sort((a, b) => a.z.localeCompare(b.z));
  }, [slide.elements]);

  const rawSelectedElement: SlideElement | undefined =
    selectedElementIds.length === 1 ? slide.elements[selectedElementIds[0]!] : undefined;

  // Selected element with live preview transform applied
  const selectedElement: SlideElement | undefined = useMemo(() => {
    if (!rawSelectedElement) return undefined;
    if (liveTransform && liveTransform.id === rawSelectedElement.id) {
      return { ...rawSelectedElement, ...liveTransform.patch } as SlideElement;
    }
    return rawSelectedElement;
  }, [rawSelectedElement, liveTransform]);

  // Click / Pointer Down on element
  const handlePointerDownElement = (elId: string, e: React.PointerEvent) => {
    e.stopPropagation();

    // Eraser tool
    if (activeTool === 'eraser') {
      commandManager.execute(deleteElementCommand, {
        slideId: slide.id,
        elementId: elId
      });
      clearSelection();
      return;
    }

    if (activeTool !== 'select') return;
    if (editingTextId === elId || editingTableId === elId) return;

    if (editingTextId && editingTextId !== elId) {
      finishTextEdit();
    }
    if (editingTableId && editingTableId !== elId) {
      setEditingTableId(null);
    }

    if (!selectedElementIds.includes(elId)) {
      toggleElementSelection(elId, e.shiftKey);
    }

    const el = slide.elements[elId];
    if (!el || el.locked) return;

    dragRef.current = {
      active: true,
      mode: 'move',
      startX: e.clientX,
      startY: e.clientY,
      elementStart: { x: el.x, y: el.y, w: el.w, h: el.h, rotation: el.rotation },
      elementId: elId,
      hasMoved: false
    };

    try {
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
  };

  // Pointer Down on Resize/Rotate Handle
  const handlePointerDownHandle = (handleType: HandleType, e: React.PointerEvent) => {
    e.stopPropagation();
    if (!selectedElement || selectedElement.locked) return;

    dragRef.current = {
      active: true,
      mode: handleType === 'rotate' ? 'rotate' : 'resize',
      handleType,
      startX: e.clientX,
      startY: e.clientY,
      elementStart: {
        x: selectedElement.x,
        y: selectedElement.y,
        w: selectedElement.w,
        h: selectedElement.h,
        rotation: selectedElement.rotation
      },
      elementId: selectedElement.id,
      hasMoved: false
    };

    try {
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
  };

  // Pointer Down on Stage Background (Clear selection / Start Marquee / Start Drawing)
  const handlePointerDownBackground = (e: React.PointerEvent) => {
    if (e.target !== e.currentTarget) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const stageX = (e.clientX - rect.left) / stageScale;
    const stageY = (e.clientY - rect.top) / stageScale;

    if (activeTool === 'pen' || activeTool === 'highlighter') {
      setDrawingPoints([{ x: stageX, y: stageY }]);
      try {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
      } catch {}
      return;
    }

    if (activeTool === 'select') {
      finishTextEdit();
      setEditingTableId(null);
      clearSelection();
      setMarquee({
        startX: stageX,
        startY: stageY,
        currentX: stageX,
        currentY: stageY
      });
      try {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
      } catch {}
    }
  };

  // Pointer Move (Handles Dragging preview, Marquee, and Drawing)
  const handlePointerMove = (e: React.PointerEvent) => {
    // 1. Drawing mode
    if (drawingPoints) {
      const rect = e.currentTarget.getBoundingClientRect();
      const stageX = (e.clientX - rect.left) / stageScale;
      const stageY = (e.clientY - rect.top) / stageScale;
      setDrawingPoints((prev) => (prev ? [...prev, { x: stageX, y: stageY }] : null));
      return;
    }

    // 2. Marquee selection
    if (marquee) {
      const rect = e.currentTarget.getBoundingClientRect();
      const stageX = (e.clientX - rect.left) / stageScale;
      const stageY = (e.clientY - rect.top) / stageScale;
      setMarquee((prev) => (prev ? { ...prev, currentX: stageX, currentY: stageY } : null));
      return;
    }

    // 3. Move / Resize / Rotate Element Preview (Atomic: do NOT spam commands!)
    if (!dragRef.current || !dragRef.current.active) return;
    const { mode, handleType, startX, startY, elementStart, elementId } = dragRef.current;

    const dx = (e.clientX - startX) / stageScale;
    const dy = (e.clientY - startY) / stageScale;

    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      dragRef.current.hasMoved = true;
    }

    if (mode === 'move') {
      const rawRect = {
        x: elementStart.x + dx,
        y: elementStart.y + dy,
        w: elementStart.w,
        h: elementStart.h
      };

      const snap = snapToStage(rawRect, 960, 540);
      setSnapGuides(snap.guides);

      // Ephemeral preview: updates UI smoothly without pushing to Yjs undo stack
      setLiveTransform({
        id: elementId,
        patch: { x: snap.x, y: snap.y }
      });
    } else if (mode === 'resize' && handleType) {
      let newX = elementStart.x;
      let newY = elementStart.y;
      let newW = elementStart.w;
      let newH = elementStart.h;

      if (handleType.includes('e')) newW = Math.max(10, elementStart.w + dx);
      if (handleType.includes('s')) newH = Math.max(10, elementStart.h + dy);
      if (handleType.includes('w')) {
        const potentialW = elementStart.w - dx;
        if (potentialW >= 10) {
          newX = elementStart.x + dx;
          newW = potentialW;
        }
      }
      if (handleType.includes('n')) {
        const potentialH = elementStart.h - dy;
        if (potentialH >= 10) {
          newY = elementStart.y + dy;
          newH = potentialH;
        }
      }

      setLiveTransform({
        id: elementId,
        patch: { x: newX, y: newY, w: newW, h: newH }
      });
    } else if (mode === 'rotate') {
      const cx = elementStart.x + elementStart.w / 2;
      const cy = elementStart.y + elementStart.h / 2;
      const currentPt = {
        x: elementStart.x + dx,
        y: elementStart.y + dy
      };
      const rad = Math.atan2(currentPt.y - cy, currentPt.x - cx);
      let deg = Math.round((rad * 180) / Math.PI + 90);
      if (deg < 0) deg += 360;

      setLiveTransform({
        id: elementId,
        patch: { rotation: deg }
      });
    }
  };

  // Pointer Up (Commit final transform once to CommandManager, or finalize marquee/drawing)
  const handlePointerUp = (e: React.PointerEvent) => {
    // 1. Finalize Drawing
    if (drawingPoints && drawingPoints.length > 1) {
      const xs = drawingPoints.map((p) => p.x);
      const ys = drawingPoints.map((p) => p.y);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      const w = Math.max(20, maxX - minX);
      const h = Math.max(20, maxY - minY);

      // Relative path string
      const d = drawingPoints
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${(p.x - minX).toFixed(1)} ${(p.y - minY).toFixed(1)}`)
        .join(' ');

      const newId = 'el-' + Math.random().toString(36).substring(2, 9);
      commandManager.execute(createElementCommand, {
        slideId: slide.id,
        element: {
          id: newId,
          type: 'path',
          name: activeTool === 'highlighter' ? 'Highlighter' : 'Pen Stroke',
          x: Math.round(minX),
          y: Math.round(minY),
          w: Math.round(w),
          h: Math.round(h),
          rotation: 0,
          flipX: false,
          flipY: false,
          opacity: activeTool === 'highlighter' ? 0.45 : 1,
          locked: false,
          hidden: false,
          d,
          stroke: activeTool === 'highlighter' ? '#facc15' : penColor,
          strokeWidth: activeTool === 'highlighter' ? 14 : penWidth,
          strokeLinecap: 'round',
          strokeLinejoin: 'round'
        }
      });
      setSelectedElementIds([newId]);
      setDrawingPoints(null);
      return;
    } else if (drawingPoints) {
      setDrawingPoints(null);
    }

    // 2. Finalize Marquee selection
    if (marquee) {
      const minX = Math.min(marquee.startX, marquee.currentX);
      const maxX = Math.max(marquee.startX, marquee.currentX);
      const minY = Math.min(marquee.startY, marquee.currentY);
      const maxY = Math.max(marquee.startY, marquee.currentY);

      // Only select if dragged more than 4px
      if (maxX - minX > 4 || maxY - minY > 4) {
        const hitIds: string[] = [];
        for (const el of sortedElements) {
          if (el.hidden) continue;
          const elRight = el.x + el.w;
          const elBottom = el.y + el.h;
          // Check AABB intersection
          if (el.x < maxX && elRight > minX && el.y < maxY && elBottom > minY) {
            hitIds.push(el.id);
          }
        }
        setSelectedElementIds(hitIds);
      }
      setMarquee(null);
    }

    // 3. Finalize Drag / Resize Transform (Atomic commit: exactly 1 undo entry!)
    if (dragRef.current && dragRef.current.active) {
      const { elementId, hasMoved } = dragRef.current;
      if (hasMoved && liveTransform && liveTransform.id === elementId) {
        commandManager.execute(updateElementTransformCommand, {
          slideId: slide.id,
          elementId,
          patch: liveTransform.patch
        });
      }
      dragRef.current = null;
      setLiveTransform(null);
      setSnapGuides([]);
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
    }
  };

  const handleDoubleClick = (el: SlideElement) => {
    if (el.type === 'text') {
      finishTextEdit();
      setEditingTableId(null);
      setTextDraft(el.content);
      editingTextRef.current = {
        slideId: slide.id,
        elementId: el.id,
        committed: el.content,
        draft: el.content
      };
      setEditingTextId(el.id);
    } else if (el.type === 'table') {
      finishTextEdit();
      setEditingTableId(el.id);
    }
  };

  return (
    <div
      className="absolute inset-0 select-none cursor-default"
      style={{
        width: '960px',
        height: '540px',
        cursor:
          activeTool === 'pen' || activeTool === 'highlighter'
            ? 'crosshair'
            : activeTool === 'eraser'
            ? 'cell'
            : 'default'
      }}
      onPointerDown={handlePointerDownBackground}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      {/* Snap Guides */}
      {snapGuides.map((guide, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            ...(guide.orientation === 'vertical'
              ? { left: `${guide.position}px`, top: 0, bottom: 0, width: '1px' }
              : { top: `${guide.position}px`, left: 0, right: 0, height: '1px' }),
            backgroundColor: '#ef4444',
            zIndex: 9999,
            pointerEvents: 'none'
          }}
        />
      ))}

      {/* Marquee Selection Rectangle */}
      {marquee && (
        <div
          style={{
            position: 'absolute',
            left: `${Math.min(marquee.startX, marquee.currentX)}px`,
            top: `${Math.min(marquee.startY, marquee.currentY)}px`,
            width: `${Math.abs(marquee.currentX - marquee.startX)}px`,
            height: `${Math.abs(marquee.currentY - marquee.startY)}px`,
            backgroundColor: 'rgba(37, 99, 235, 0.12)',
            border: '1px solid #2563eb',
            pointerEvents: 'none',
            zIndex: 9998
          }}
        />
      )}

      {/* Live Freehand Drawing Path Preview */}
      {drawingPoints && drawingPoints.length > 1 && (
        <svg
          className="absolute inset-0 pointer-events-none"
          style={{ width: '960px', height: '540px', zIndex: 9997 }}
        >
          <path
            d={drawingPoints
              .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
              .join(' ')}
            fill="none"
            stroke={activeTool === 'highlighter' ? '#facc15' : penColor}
            strokeWidth={activeTool === 'highlighter' ? 14 : penWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={activeTool === 'highlighter' ? 0.45 : 1}
          />
        </svg>
      )}

      {/* Element Hit Targets & Selection Outlines (Sorted by Z for identical stacking!) */}
      {sortedElements.map((el, index) => {
        if (el.hidden) return null;
        const isSelected = selectedElementIds.includes(el.id);
        const isEditingText = editingTextId === el.id;
        const isEditingTable = editingTableId === el.id;

        // Apply live preview transform if currently dragging this element
        const displayEl =
          liveTransform && liveTransform.id === el.id ? { ...el, ...liveTransform.patch } : el;

        return (
          <div
            key={el.id}
            data-testid={`overlay-element-${el.id}`}
            onPointerDown={(e) => handlePointerDownElement(el.id, e)}
            onDoubleClick={() => handleDoubleClick(el)}
            style={{
              position: 'absolute',
              left: `${displayEl.x}px`,
              top: `${displayEl.y}px`,
              width: `${displayEl.w}px`,
              height: `${displayEl.h}px`,
              transform: `rotate(${displayEl.rotation}deg)`,
              transformOrigin: 'center center',
              cursor:
                activeTool === 'eraser'
                  ? 'cell'
                  : el.locked
                  ? 'default'
                  : 'move',
              pointerEvents: isEditingText || isEditingTable ? 'none' : 'auto',
              border: isSelected
                ? '1.5px solid #2563eb'
                : '1px solid transparent',
              boxShadow: isSelected ? '0 0 0 1px rgba(37, 99, 235, 0.2)' : 'none',
              zIndex: index + 1
            }}
            className={!isSelected && activeTool === 'select' ? 'hover:border-blue-300/70 transition-colors' : ''}
          >
            {/* Inline Text Input when double clicked */}
            {isEditingText && el.type === 'text' && (
              <textarea
                autoFocus
                aria-label="Edit slide text"
                value={textDraft}
                style={{
                  width: '100%',
                  height: '100%',
                  resize: 'none',
                  background: 'white',
                  border: '1.5px solid #2563eb',
                  borderRadius: '2px',
                  boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                  outline: 'none',
                  fontSize: `${el.fontSize}px`,
                  fontFamily: el.fontFamily,
                  fontWeight: el.bold ? 'bold' : 'normal',
                  fontStyle: el.italic ? 'italic' : 'normal',
                  color: el.color,
                  textAlign: el.align,
                  pointerEvents: 'auto',
                  padding: '4px',
                  lineHeight: 1.25,
                  zIndex: 9999
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setTextDraft(val);
                  if (editingTextRef.current) {
                    editingTextRef.current.draft = val;
                  }
                  if (textCommitTimerRef.current) {
                    clearTimeout(textCommitTimerRef.current);
                  }
                  textCommitTimerRef.current = setTimeout(() => {
                    commitTextEdit();
                  }, 200);
                }}
                onBlur={() => {
                  finishTextEdit();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    finishTextEdit();
                  }
                }}
              />
            )}

            {/* Inline Table Editor when double clicked */}
            {isEditingTable && el.type === 'table' && (
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  pointerEvents: 'auto',
                  backgroundColor: '#ffffff',
                  border: '2px solid #2563eb',
                  boxShadow: '0 8px 20px rgba(0, 0, 0, 0.15)',
                  zIndex: 9999
                }}
                onPointerDown={(e) => e.stopPropagation()}
              >
                <table
                  style={{
                    width: '100%',
                    height: '100%',
                    borderCollapse: 'collapse',
                    tableLayout: 'fixed'
                  }}
                >
                  <tbody>
                    {Array.from({ length: el.rows }).map((_, r) => {
                      const isHeader = el.headerRow && r === 0;
                      return (
                        <tr
                          key={r}
                          style={{
                            backgroundColor: isHeader ? el.headerBg : '#ffffff'
                          }}
                        >
                          {Array.from({ length: el.cols }).map((_, c) => {
                            const cellVal = el.data?.[r]?.[c] ?? '';
                            return (
                              <td
                                key={c}
                                style={{
                                  border: `1px solid ${el.borderColor}`,
                                  padding: 0
                                }}
                              >
                                <input
                                  type="text"
                                  aria-label={`Table cell row ${r + 1} column ${c + 1}`}
                                  autoFocus={r === 0 && c === 0}
                                  value={cellVal}
                                  onChange={(e) => {
                                    const nextData = Array.from({ length: el.rows }, (_, ri) =>
                                      Array.from({ length: el.cols }, (_, ci) =>
                                        ri === r && ci === c
                                          ? e.target.value
                                          : (el.data?.[ri]?.[ci] ?? '')
                                      )
                                    );
                                    commandManager.execute(updateElementStyleCommand, {
                                      slideId: slide.id,
                                      elementId: el.id,
                                      patch: { data: nextData }
                                    });
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Escape') {
                                      e.preventDefault();
                                      setEditingTableId(null);
                                    }
                                  }}
                                  style={{
                                    width: '100%',
                                    height: '100%',
                                    border: 'none',
                                    outline: 'none',
                                    padding: '4px 8px',
                                    fontSize: '14px',
                                    fontWeight: isHeader ? 600 : 400,
                                    color: isHeader ? el.headerColor : '#0f172a',
                                    backgroundColor: 'transparent'
                                  }}
                                />
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}

      {/* Handles for single selected element */}
      {selectedElement && !editingTextId && !editingTableId && (
        <div
          style={{
            position: 'absolute',
            left: `${selectedElement.x}px`,
            top: `${selectedElement.y}px`,
            width: `${selectedElement.w}px`,
            height: `${selectedElement.h}px`,
            transform: `rotate(${selectedElement.rotation}deg)`,
            transformOrigin: 'center center',
            pointerEvents: 'none',
            zIndex: 9990
          }}
        >
          {/* Rotate stem line */}
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '-24px',
              width: '1.5px',
              height: '24px',
              backgroundColor: '#2563eb',
              transform: 'translateX(-50%)',
              pointerEvents: 'none'
            }}
          />

          {/* Size dimension badge while resizing */}
          {dragRef.current?.mode === 'resize' && (
            <div
              className="absolute -top-11 left-1/2 -translate-x-1/2 bg-slate-900/95 text-white text-[10px] font-mono px-2 py-0.5 rounded shadow-lg pointer-events-none whitespace-nowrap z-50"
            >
              {Math.round(selectedElement.w)} × {Math.round(selectedElement.h)} pt
            </div>
          )}

          {getHandlePositions(
            { x: 0, y: 0, w: selectedElement.w, h: selectedElement.h },
            0
          ).map((h) => {
            const isRotate = h.type === 'rotate';

            return (
              <div
                key={h.type}
                data-handle={h.type}
                onPointerDown={(e) => handlePointerDownHandle(h.type, e)}
                style={{
                  position: 'absolute',
                  left: `${h.x - (isRotate ? 6 : 4)}px`,
                  top: `${h.y - (isRotate ? 6 : 4)}px`,
                  width: isRotate ? '12px' : '8px',
                  height: isRotate ? '12px' : '8px',
                  backgroundColor: '#ffffff',
                  border: '1.5px solid #2563eb',
                  borderRadius: isRotate ? '50%' : '1px',
                  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.3)',
                  cursor: h.cursor,
                  pointerEvents: 'auto',
                  zIndex: 9995
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
