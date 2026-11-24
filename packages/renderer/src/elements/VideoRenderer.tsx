import React from 'react';
import type { VideoElement } from '@deckforge/doc-model';

export interface VideoRendererProps {
  element: VideoElement;
}

export const VideoRenderer: React.FC<VideoRendererProps> = ({ element }) => {
  return (
    <div className="w-full h-full relative overflow-hidden bg-slate-900 rounded">
      <video
        src={element.src}
        controls={element.controls}
        autoPlay={element.autoplay}
        loop={element.loop}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          display: 'block'
        }}
      />
    </div>
  );
};
