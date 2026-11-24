export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type HandleType = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'rotate';

export interface HandlePosition {
  type: HandleType;
  x: number;
  y: number;
  cursor: string;
}

export function rotatePoint(point: Point, center: Point, angleDeg: number): Point {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return {
    x: center.x + (dx * cos - dy * sin),
    y: center.y + (dx * sin + dy * cos)
  };
}

export function getHandlePositions(rect: Rect, rotation = 0): HandlePosition[] {
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const center = { x: cx, y: cy };

  const rawHandles: { type: HandleType; x: number; y: number; cursor: string }[] = [
    { type: 'nw', x: rect.x, y: rect.y, cursor: 'nwse-resize' },
    { type: 'n', x: cx, y: rect.y, cursor: 'ns-resize' },
    { type: 'ne', x: rect.x + rect.w, y: rect.y, cursor: 'nesw-resize' },
    { type: 'e', x: rect.x + rect.w, y: cy, cursor: 'ew-resize' },
    { type: 'se', x: rect.x + rect.w, y: rect.y + rect.h, cursor: 'nwse-resize' },
    { type: 's', x: cx, y: rect.y + rect.h, cursor: 'ns-resize' },
    { type: 'sw', x: rect.x, y: rect.y + rect.h, cursor: 'nesw-resize' },
    { type: 'w', x: rect.x, y: cy, cursor: 'ew-resize' },
    { type: 'rotate', x: cx, y: rect.y - 24, cursor: 'crosshair' }
  ];

  if (rotation === 0) {
    return rawHandles;
  }

  return rawHandles.map((h) => {
    const rotated = rotatePoint({ x: h.x, y: h.y }, center, rotation);
    return {
      type: h.type,
      x: rotated.x,
      y: rotated.y,
      cursor: h.cursor
    };
  });
}
