import React from 'react';
import type { TextElement } from '@deckforge/doc-model';

export interface TextRendererProps {
  element: TextElement;
}

export const TextRenderer: React.FC<TextRendererProps> = ({ element }) => {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent:
          element.verticalAlign === 'middle'
            ? 'center'
            : element.verticalAlign === 'bottom'
            ? 'flex-end'
            : 'flex-start',
        textAlign: element.align,
        fontSize: `${element.fontSize}px`,
        fontFamily: element.fontFamily,
        color: element.color,
        fontWeight: element.bold ? 'bold' : 'normal',
        fontStyle: element.italic ? 'italic' : 'normal',
        textDecoration: element.underline ? 'underline' : 'none',
        lineHeight: 1.25,
        wordBreak: 'break-word',
        userSelect: 'none',
        padding: '4px'
      }}
    >
      {element.content}
    </div>
  );
};
