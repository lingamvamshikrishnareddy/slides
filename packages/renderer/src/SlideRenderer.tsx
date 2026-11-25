import React from 'react';
import type { Slide, Theme, SlideElement } from '@deckforge/doc-model';
import { TextRenderer } from './elements/TextRenderer.js';
import { ShapeRenderer } from './elements/ShapeRenderer.js';
import { ImageRenderer } from './elements/ImageRenderer.js';
import { VideoRenderer } from './elements/VideoRenderer.js';
import { TableRenderer } from './elements/TableRenderer.js';
import { AudioRenderer } from './elements/AudioRenderer.js';
import { PathRenderer } from './elements/PathRenderer.js';

export type RenderMode = 'edit' | 'thumb' | 'present' | 'export';

export interface SlideRendererProps {
  slide: Slide;
  theme?: Theme;
  mode?: RenderMode;
  scale?: number;
  className?: string;
  style?: React.CSSProperties;
}

export const STAGE_WIDTH = 960;
export const STAGE_HEIGHT = 540;

export const SlideRenderer: React.FC<SlideRendererProps> = ({
  slide,
  mode = 'edit',
  scale = 1,
  className = '',
  style
}) => {
  // Sort elements by fractional-indexing z key
  const elements = Object.values(slide.elements).sort((a, b) => a.z.localeCompare(b.z));

  return (
    <div
      data-testid="slide-stage"
      data-mode={mode}
      className={`relative select-none overflow-hidden ${className}`}
      style={{
        width: `${STAGE_WIDTH}px`,
        height: `${STAGE_HEIGHT}px`,
        backgroundColor: slide.background,
        transform: `scale(${scale})`,
        transformOrigin: 'top left',
        ...style
      }}
    >
      {elements.map((el, index) => {
        if (el.hidden) return null;

        const elTransform = `translate(${el.x}px, ${el.y}px) rotate(${el.rotation}deg) scale(${el.flipX ? -1 : 1}, ${el.flipY ? -1 : 1})`;

        return (
          <div
            key={el.id}
            data-element-id={el.id}
            data-element-type={el.type}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: `${el.w}px`,
              height: `${el.h}px`,
              opacity: el.opacity,
              transform: elTransform,
              transformOrigin: 'center center',
              pointerEvents: 'none',
              zIndex: index + 1
            }}
          >
            {renderElementContent(el)}
          </div>
        );
      })}
    </div>
  );
};

function renderElementContent(el: SlideElement) {
  switch (el.type) {
    case 'text':
      return <TextRenderer element={el} />;
    case 'shape':
      return <ShapeRenderer element={el} />;
    case 'image':
      return <ImageRenderer element={el} />;
    case 'video':
      return <VideoRenderer element={el} />;
    case 'table':
      return <TableRenderer element={el} />;
    case 'audio':
      return <AudioRenderer element={el} />;
    case 'path':
      return <PathRenderer element={el} />;
    default:
      return null;
  }
}
