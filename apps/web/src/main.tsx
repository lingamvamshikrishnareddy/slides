import React from 'react';
import ReactDOM from 'react-dom/client';
import { EditorShell, PlatformProvider } from '@deckforge/app';
import { WebPlatformAdapter } from '@deckforge/platform';
import './index.css';

const platformAdapter = new WebPlatformAdapter();

const rootElement = document.getElementById('root');
if (rootElement) {
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <PlatformProvider adapter={platformAdapter}>
        <EditorShell />
      </PlatformProvider>
    </React.StrictMode>
  );
}
