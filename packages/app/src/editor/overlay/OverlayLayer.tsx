import React, { useState, useRef } from 'react';
import type { Slide, SlideElement } from '@deckforge/doc-model';
import { CommandManager, updateElementTransformCommand, updateElementStyleCommand } from '@deckforge/commands';
import { getHandlePositions, snapToStage, HandleType } from '@deckforge/geometry';
import { useEditorUIStore } from '../../state/editorStore.js';

export interface OverlayLayerProps {
  slide: Slide;
  commandManager: CommandManager;
  stageScale: number;
}

export const OverlayLayer: React.FC<OverlayLayerProps> = ({
  slide,
  commandManager,
  stageScale
}) => {
  const { selectedElementIds, toggleElementSelection } = useEditorUIStore();
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [snapGuides, setSnapGuides] = useState<{ position: number; orientation: 'horizontal' | 'vertical' }[]>([]);

  // Dragging state
  const dragRef = useRef<{
    active: boolean;
    mode: 'move' | 'resize' | 'rotate';
    handleType?: HandleType;
    startX: number;
    startY: number;
    elementStart: { x: number; y: number; w: number; h: number; rotation: number };
    elementId: string;
  } | null>(null);

  const selectedElement: SlideElement | undefined =
    selectedElementIds.length === 1 ? slide.elements[selectedElementIds[0]!] : undefined;

  const handlePointerDownElement = (elId: string, e: React.PointerEvent) => {
    e.stopPropagation();
    if (editingTextId === elId) return;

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
      elementId: elId
    };

    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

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
      elementId: selectedElement.id
    };

    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current || !dragRef.current.active) return;
    const { mode, handleType, startX, startY, elementStart, elementId } = dragRef.current;

    const dx = (e.clientX - startX) / stageScale;
    const dy = (e.clientY - startY) / stageScale;

    if (mode === 'move') {
      const rawRect = {
        x: elementStart.x + dx,
        y: elementStart.y + dy,
        w: elementStart.w,
        h: elementStart.h
      };

      const snap = snapToStage(rawRect, 960, 540);
      setSnapGuides(snap.guides);

      commandManager.execute(updateElementTransformCommand, {
        slideId: slide.id,
        elementId,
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

      commandManager.execute(updateElementTransformCommand, {
        slideId: slide.id,
        elementId,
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

      commandManager.execute(updateElementTransformCommand, {
        slideId: slide.id,
        elementId,
        patch: { rotation: deg }
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (dragRef.current) {
      dragRef.current = null;
      setSnapGuides([]);
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
    }
  };

  const handleDoubleClick = (el: SlideElement) => {
    if (el.type === 'text') {
      setEditingTextId(el.id);
    }
  };

  return (
    <div
      className="absolute inset-0 pointer-events-none"
      style={{ width: '960px', height: '540px' }}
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
            zIndex: 9999
          }}
        />
      ))}

      {/* Click / Select targets for elements */}
      {Object.values(slide.elements).map((el) => {
        if (el.hidden) return null;
        const isSelected = selectedElementIds.includes(el.id);
        const isEditingText = editingTextId === el.id;

        return (
          <div
            key={el.id}
            data-testid={`overlay-element-${el.id}`}
            onPointerDown={(e) => handlePointerDownElement(el.id, e)}
            onDoubleClick={() => handleDoubleClick(el)}
            style={{
              position: 'absolute',
              left: `${el.x}px`,
              top: `${el.y}px`,
              width: `${el.w}px`,
              height: `${el.h}px`,
              transform: `rotate(${el.rotation}deg)`,
              transformOrigin: 'center center',
              cursor: el.locked ? 'default' : 'move',
              pointerEvents: isEditingText ? 'none' : 'auto',
              border: isSelected ? '1.5px solid #2563eb' : '1px dashed transparent'
            }}
          >
            {/* Inline Text Input when double clicked */}
            {isEditingText && el.type === 'text' && (
              <textarea
                autoFocus
                defaultValue={el.content}
                style={{
                  width: '100%',
                  height: '100%',
                  resize: 'none',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  fontSize: `${el.fontSize}px`,
                  fontFamily: el.fontFamily,
                  color: el.color,
                  textAlign: el.align,
                  pointerEvents: 'auto'
                }}
                onBlur={(e) => {
                  commandManager.execute(updateElementStyleCommand, {
                    slideId: slide.id,
                    elementId: el.id,
                    patch: { content: e.target.value }
                  });
                  setEditingTextId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setEditingTextId(null);
                  }
                }}
              />
            )}
          </div>
        );
      })}

      {/* Handles for single selected element */}
      {selectedElement && !editingTextId && (
        <div
          style={{
            position: 'absolute',
            left: `${selectedElement.x}px`,
            top: `${selectedElement.y}px`,
            width: `${selectedElement.w}px`,
            height: `${selectedElement.h}px`,
            transform: `rotate(${selectedElement.rotation}deg)`,
            transformOrigin: 'center center',
            pointerEvents: 'none'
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
                  left: `${h.x - (isRotate ? 5 : 4)}px`,
                  top: `${h.y - (isRotate ? 5 : 4)}px`,
                  width: isRotate ? '10px' : '8px',
                  height: isRotate ? '10px' : '8px',
                  backgroundColor: '#ffffff',
                  border: '1.5px solid #2563eb',
                  borderRadius: isRotate ? '50%' : '1px',
                  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.25)',
                  cursor: h.cursor,
                  pointerEvents: 'auto',
                  zIndex: 1000
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
