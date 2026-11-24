import React, { useState, useEffect, useMemo } from 'react';
import type { Deck } from '@deckforge/doc-model';
import {
  createInitialDeck,
  deckJsonToYDoc,
  yDocToDeckJson
} from '@deckforge/doc-model';
import { CommandManager } from '@deckforge/commands';
import { useEditorUIStore } from '../state/editorStore.js';
import { Toolbar } from './toolbar/Toolbar.js';
import { Filmstrip } from './filmstrip/Filmstrip.js';
import { Canvas } from './canvas/Canvas.js';
import { PresentView } from './present/PresentView.js';

export interface EditorShellProps {
  initialDeck?: Deck;
}

export const EditorShell: React.FC<EditorShellProps> = ({ initialDeck }) => {
  const [doc, setDoc] = useState(() => deckJsonToYDoc(initialDeck ?? createInitialDeck()));
  const [deck, setDeck] = useState<Deck>(() => yDocToDeckJson(doc));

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

  // Synchronize Yjs mutations to React deck state
  useEffect(() => {
    const handleUpdate = () => {
      setDeck(yDocToDeckJson(doc));
    };

    doc.on('update', handleUpdate);
    return () => {
      doc.off('update', handleUpdate);
    };
  }, [doc]);

  const handleDeckLoaded = (newDeck: Deck) => {
    const newDoc = deckJsonToYDoc(newDeck);
    setDoc(newDoc);
    setDeck(newDeck);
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
