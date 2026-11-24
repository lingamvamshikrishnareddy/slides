import { Rect } from './handles.js';

export interface SnapGuide {
  position: number;
  orientation: 'horizontal' | 'vertical';
}

export interface SnapResult {
  x: number;
  y: number;
  guides: SnapGuide[];
}

export function snapToStage(rect: Rect, stageWidth = 960, stageHeight = 540, threshold = 6): SnapResult {
  let { x, y } = rect;
  const guides: SnapGuide[] = [];

  const cx = x + rect.w / 2;
  const cy = y + rect.h / 2;
  const right = x + rect.w;
  const bottom = y + rect.h;

  const stageCenterX = stageWidth / 2;
  const stageCenterY = stageHeight / 2;

  // Horizontal center snap
  if (Math.abs(cx - stageCenterX) <= threshold) {
    x = stageCenterX - rect.w / 2;
    guides.push({ position: stageCenterX, orientation: 'vertical' });
  } else if (Math.abs(x) <= threshold) {
    x = 0;
    guides.push({ position: 0, orientation: 'vertical' });
  } else if (Math.abs(right - stageWidth) <= threshold) {
    x = stageWidth - rect.w;
    guides.push({ position: stageWidth, orientation: 'vertical' });
  }

  // Vertical center snap
  if (Math.abs(cy - stageCenterY) <= threshold) {
    y = stageCenterY - rect.h / 2;
    guides.push({ position: stageCenterY, orientation: 'horizontal' });
  } else if (Math.abs(y) <= threshold) {
    y = 0;
    guides.push({ position: 0, orientation: 'horizontal' });
  } else if (Math.abs(bottom - stageHeight) <= threshold) {
    y = stageHeight - rect.h;
    guides.push({ position: stageHeight, orientation: 'horizontal' });
  }

  return { x, y, guides };
}
