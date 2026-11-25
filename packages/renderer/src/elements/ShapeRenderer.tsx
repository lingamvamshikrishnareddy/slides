import React from 'react';
import type { ShapeElement } from '@deckforge/doc-model';

export interface ShapeRendererProps {
  element: ShapeElement;
}

export const ShapeRenderer: React.FC<ShapeRendererProps> = ({ element }) => {
  const { shapeType, fill, stroke, strokeWidth, cornerRadius, w, h } = element;

  return (
    <svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${w} ${h}`}
      style={{ display: 'block', overflow: 'visible' }}
    >
      {shapeType === 'ellipse' && (
        <ellipse
          cx={w / 2}
          cy={h / 2}
          rx={Math.max(0, (w - strokeWidth) / 2)}
          ry={Math.max(0, (h - strokeWidth) / 2)}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      )}

      {shapeType === 'rect' && (
        <rect
          x={strokeWidth / 2}
          y={strokeWidth / 2}
          width={Math.max(0, w - strokeWidth)}
          height={Math.max(0, h - strokeWidth)}
          rx={cornerRadius}
          ry={cornerRadius}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      )}

      {shapeType === 'triangle' && (
        <polygon
          points={`${w / 2},${strokeWidth} ${w - strokeWidth},${h - strokeWidth} ${strokeWidth},${h - strokeWidth}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      )}

      {shapeType === 'star' && (
        <polygon
          points={`${w * 0.5},${h * 0.05} ${w * 0.62},${h * 0.38} ${w * 0.98},${h * 0.38} ${w * 0.69},${h * 0.6} ${w * 0.8},${h * 0.95} ${w * 0.5},${h * 0.74} ${w * 0.2},${h * 0.95} ${w * 0.31},${h * 0.6} ${w * 0.02},${h * 0.38} ${w * 0.38},${h * 0.38}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      )}

      {shapeType === 'arrow' && (
        <polygon
          points={`${strokeWidth},${h * 0.3} ${w * 0.6},${h * 0.3} ${w * 0.6},${strokeWidth} ${w - strokeWidth},${h * 0.5} ${w * 0.6},${h - strokeWidth} ${w * 0.6},${h * 0.7} ${strokeWidth},${h * 0.7}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      )}

      {shapeType === 'diamond' && (
        <polygon
          points={`${w / 2},${strokeWidth} ${w - strokeWidth},${h / 2} ${w / 2},${h - strokeWidth} ${strokeWidth},${h / 2}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      )}

      {shapeType === 'hexagon' && (
        <polygon
          points={`${w * 0.25},${strokeWidth} ${w * 0.75},${strokeWidth} ${w - strokeWidth},${h / 2} ${w * 0.75},${h - strokeWidth} ${w * 0.25},${h - strokeWidth} ${strokeWidth},${h / 2}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      )}

      {shapeType === 'callout' && (
        <path
          d={`M ${cornerRadius + strokeWidth} ${strokeWidth} H ${w - cornerRadius - strokeWidth} A ${cornerRadius} ${cornerRadius} 0 0 1 ${w - strokeWidth} ${cornerRadius + strokeWidth} V ${h * 0.7} A ${cornerRadius} ${cornerRadius} 0 0 1 ${w - cornerRadius - strokeWidth} ${h * 0.7 + strokeWidth} H ${w * 0.45} L ${w * 0.25} ${h - strokeWidth} L ${w * 0.35} ${h * 0.7 + strokeWidth} H ${cornerRadius + strokeWidth} A ${cornerRadius} ${cornerRadius} 0 0 1 ${strokeWidth} ${h * 0.7} V ${cornerRadius + strokeWidth} A ${cornerRadius} ${cornerRadius} 0 0 1 ${cornerRadius + strokeWidth} ${strokeWidth} Z`}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};
