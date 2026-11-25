import React from 'react';
import type { AudioElement } from '@deckforge/doc-model';

export interface AudioRendererProps {
  element: AudioElement;
}

export const AudioRenderer: React.FC<AudioRendererProps> = ({ element }) => {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#f1f5f9',
        borderRadius: '8px',
        border: '1px solid #cbd5e1',
        padding: '6px'
      }}
    >
      <audio
        src={element.src}
        controls={element.controls}
        autoPlay={element.autoplay}
        loop={element.loop}
        style={{ width: '100%', height: '36px' }}
      />
    </div>
  );
};
