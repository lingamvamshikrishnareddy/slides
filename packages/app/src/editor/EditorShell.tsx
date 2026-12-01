import React, { useState, useEffect, useMemo, useRef } from 'react';
import type { Deck } from '@deckforge/doc-model';
import {
  createInitialDeck,
  deckJsonToYDoc,
  yDocToDeckJson
} from '@deckforge/doc-model';
import { CommandManager } from '@deckforge/commands';
import { useEditorUIStore } from '../state/editorStore.js';
import { loadAutosavedDeck, saveAutosavedDeck } from '../state/localPersistence.js';
import { Toolbar } from './toolbar/Toolbar.js';
import { Filmstrip } from './filmstrip/Filmstrip.js';
import { Canvas } from './canvas/Canvas.js';
import { PresentView } from './present/PresentView.js';

export interface EditorShellProps {
  initialDeck?: Deck;
}

export const EditorShell: React.FC<EditorShellProps> = ({ initialDeck }) => {
  const shouldPersist = initialDeck === undefined;

  const [doc, setDoc] = useState(() =>
    deckJsonToYDoc(initialDeck ?? loadAutosavedDeck() ?? createInitialDeck())
  );
  const [deck, setDeck] = useState<Deck>(() => yDocToDeckJson(doc));
  const latestDeckRef = useRef<Deck>(deck);
  latestDeckRef.current = deck;

  const commandManager = useMemo(() => new CommandManager(doc), [doc]);
  const { selectedSlideId, setSelectedSlideId, isPresenting, setIsPresenting } = useEditorUIStore();

  // Select first slide on initial load or change
  useEffect(() => {
    if (!selectedSlideId && deck.slideOrder.length > 0) {
      setSelectedSlideId(deck.slideOrder[0]!);
    } else if (selectedSlideId && !deck.slides[selectedSlideId] && deck.slideOrder.length > 0) {
      setSelectedSlideId(deck.slideOrder[0]!);
    }
  }, [deck, selectedSlideId, setSelectedSlideId]);

  // Synchronize Yjs mutations to React deck state and persist locally
  useEffect(() => {
    let saveTimer: ReturnType<typeof setTimeout> | null = null;

    const flushSave = () => {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      if (shouldPersist) {
        saveAutosavedDeck(latestDeckRef.current);
      }
    };

    const handleUpdate = () => {
      const nextDeck = yDocToDeckJson(doc);
      latestDeckRef.current = nextDeck;
      setDeck(nextDeck);

      if (shouldPersist) {
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
          saveAutosavedDeck(latestDeckRef.current);
          saveTimer = null;
        }, 150);
      }
    };

    doc.on('update', handleUpdate);
    window.addEventListener('beforeunload', flushSave);

    return () => {
      doc.off('update', handleUpdate);
      window.removeEventListener('beforeunload', flushSave);
      flushSave();
    };
  }, [doc, shouldPersist]);

  const handleDeckLoaded = (newDeck: Deck) => {
    const newDoc = deckJsonToYDoc(newDeck);
    latestDeckRef.current = newDeck;
    setDoc(newDoc);
    setDeck(newDeck);
    if (shouldPersist) {
      saveAutosavedDeck(newDeck);
    }
    if (newDeck.slideOrder.length > 0) {
      setSelectedSlideId(newDeck.slideOrder[0]!);
    }
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-100 font-sans">
      <Toolbar deck={deck} commandManager={commandManager} onDeckLoaded={handleDeckLoaded} />
      <div className="flex flex-1 overflow-hidden">
        <Filmstrip deck={deck} commandManager={commandManager} />
        <Canvas deck={deck} commandManager={commandManager} />
      </div>

      {/* Presentation Mode Overlay */}
      {isPresenting && (
        <PresentView
          deck={deck}
          initialSlideId={selectedSlideId ?? undefined}
          onExit={() => setIsPresenting(false)}
        />
      )}
    </div>
  );
};
