import React from 'react';
import type { ImageElement } from '@deckforge/doc-model';

export interface ImageRendererProps {
  element: ImageElement;
}

export const ImageRenderer: React.FC<ImageRendererProps> = ({ element }) => {
  return (
    <img
      src={element.src}
      alt={element.altText ?? element.name}
      style={{
        width: '100%',
        height: '100%',
        objectFit: element.fit,
        pointerEvents: 'none',
        userSelect: 'none',
        display: 'block'
      }}
    />
  );
};
