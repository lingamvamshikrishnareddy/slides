import React from 'react';
import type { PathElement } from '@deckforge/doc-model';

export interface PathRendererProps {
  element: PathElement;
}

export const PathRenderer: React.FC<PathRendererProps> = ({ element }) => {
  const { d, stroke, strokeWidth, strokeLinecap, strokeLinejoin, w, h } = element;

  return (
    <svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${w} ${h}`}
      style={{ display: 'block', overflow: 'visible' }}
    >
      <path
        d={d}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap={strokeLinecap}
        strokeLinejoin={strokeLinejoin}
      />
    </svg>
  );
};
