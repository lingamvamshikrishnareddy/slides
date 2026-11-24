import { describe, it, expect } from 'vitest';
import { getHandlePositions, snapToStage } from '../index.js';

describe('packages/geometry', () => {
  it('calculates 8 resize handles + rotate handle for non-rotated rect', () => {
    const handles = getHandlePositions({ x: 100, y: 100, w: 200, h: 100 }, 0);
    expect(handles.length).toBe(9);

    const nw = handles.find((h) => h.type === 'nw');
    expect(nw).toEqual({ type: 'nw', x: 100, y: 100, cursor: 'nwse-resize' });

    const rotate = handles.find((h) => h.type === 'rotate');
    expect(rotate).toEqual({ type: 'rotate', x: 200, y: 76, cursor: 'crosshair' });
  });

  it('snaps rect close to center to exact center', () => {
    // 960/2 = 480 center. Width 100 -> x should be 430. If x is 432, it should snap to 430.
    const result = snapToStage({ x: 432, y: 100, w: 100, h: 50 });
    expect(result.x).toBe(430);
    expect(result.guides.length).toBeGreaterThan(0);
  });
});
