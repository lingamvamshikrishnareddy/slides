import React, { useState, useEffect, useMemo, useRef } from 'react';
import type { Deck } from '@deckforge/doc-model';
import {
  createInitialDeck,
  deckJsonToYDoc,
  yDocToDeckJson
} from '@deckforge/doc-model';
import { CommandManager } from '@deckforge/commands';
import type { LibraryDocument, LiveSession } from '@deckforge/ai';
import { createLibraryDocumentFromDeck } from '@deckforge/importers';
import { useEditorUIStore } from '../state/editorStore.js';
import { loadAutosavedDeck, saveAutosavedDeck } from '../state/localPersistence.js';
import {
  decodeSharedDocumentFromHash,
  deleteLibraryDocument,
  loadLibraryDocuments,
  loadLiveSessions,
  loadUserStudyProfile,
  saveLibraryDocument,
  saveLiveSession,
  saveUserStudyProfile
} from '../state/libraryPersistence.js';
import { Toolbar } from './toolbar/Toolbar.js';
import { Filmstrip } from './filmstrip/Filmstrip.js';
import { Canvas } from './canvas/Canvas.js';
import { PresentView } from './present/PresentView.js';
import { PresentationsHub } from '../presenter/PresentationsHub.js';
import { LibraryWorkspace } from '../library/LibraryWorkspace.js';
import { LiveVoiceRoom } from '../presenter/LiveVoiceRoom.js';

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
  const {
    activeWorkspace,
    setActiveWorkspace,
    selectedSlideId,
    setSelectedSlideId,
    isPresenting,
    setIsPresenting
  } = useEditorUIStore();

  // Module A & B persistent library + session analytics state
  const [libraryDocs, setLibraryDocs] = useState<LibraryDocument[]>([]);
  const [liveSessions, setLiveSessions] = useState<LiveSession[]>([]);
  const [profile, setProfile] = useState(() => loadUserStudyProfile());
  const [liveTarget, setLiveTarget] = useState<{
    document: LibraryDocument;
    mode: 'presenter' | 'class';
    startPageIndex: number;
  } | null>(null);

  // Load persisted library, sessions, and optional ?share= link on mount
  useEffect(() => {
    let active = true;
    void (async () => {
      const [docs, sess] = await Promise.all([loadLibraryDocuments(), loadLiveSessions()]);
      if (!active) return;
      setLibraryDocs(docs);
      setLiveSessions(sess);

      if (typeof window !== 'undefined' && window.location.search.includes('share=')) {
        const params = new URLSearchParams(window.location.search);
        const token = params.get('share');
        if (token) {
          const fromHash = decodeSharedDocumentFromHash(window.location.hash);
          const matched = fromHash ?? docs.find((d) => d.shareToken === token) ?? null;
          if (matched) {
            setLiveTarget({
              document: matched,
              mode: matched.sourceType === 'deck' || matched.sourceType === 'pptx' ? 'presenter' : 'class',
              startPageIndex: 0
            });
          }
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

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

  const handleUpsertLibraryDoc = async (nextDoc: LibraryDocument) => {
    setLibraryDocs((prev) => [nextDoc, ...prev.filter((d) => d.id !== nextDoc.id)]);
    await saveLibraryDocument(nextDoc);
  };

  const handleDeleteLibraryDoc = async (id: string) => {
    setLibraryDocs((prev) => prev.filter((d) => d.id !== id));
    await deleteLibraryDocument(id);
  };

  const handleSaveSession = (session: LiveSession) => {
    setLiveSessions((prev) => [session, ...prev.filter((s) => s.sessionId !== session.sessionId)]);
    void saveLiveSession(session);
  };

  const handleLaunchEditorAIPresent = () => {
    const existing = libraryDocs.find((d) => d.id === deck.id);
    const liveDoc = existing
      ? { ...createLibraryDocumentFromDeck(deck, 0, 'deck'), presenterConfig: existing.presenterConfig }
      : createLibraryDocumentFromDeck(deck, 0, 'deck');
    void handleUpsertLibraryDoc(liveDoc);
    const currentIdx = selectedSlideId ? Math.max(0, deck.slideOrder.indexOf(selectedSlideId)) : 0;
    setLiveTarget({
      document: liveDoc,
      mode: 'presenter',
      startPageIndex: currentIdx
    });
  };

  const presentationsList = useMemo(
    () => libraryDocs.filter((d) => d.sourceType === 'pptx' || d.sourceType === 'deck'),
    [libraryDocs]
  );

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-100 font-sans">
      {activeWorkspace === 'editor' && (
        <>
          <Toolbar
            deck={deck}
            commandManager={commandManager}
            onDeckLoaded={handleDeckLoaded}
            onOpenAIPresenter={() => setActiveWorkspace('presenter')}
            onOpenLibrary={() => setActiveWorkspace('library')}
            onLaunchAIPresent={handleLaunchEditorAIPresent}
          />
          <div className="flex flex-1 overflow-hidden">
            <Filmstrip deck={deck} commandManager={commandManager} />
            <Canvas deck={deck} commandManager={commandManager} />
          </div>
        </>
      )}

      {activeWorkspace === 'presenter' && (
        <PresentationsHub
          presentations={presentationsList}
          sessions={liveSessions}
          activeEditorDeck={deck}
          geminiApiKey={profile.geminiApiKey}
          onSaveGeminiKey={(key) => {
            const next = { ...profile, geminiApiKey: key || undefined };
            setProfile(next);
            saveUserStudyProfile(next);
          }}
          onUpsertPresentation={handleUpsertLibraryDoc}
          onDeletePresentation={handleDeleteLibraryDoc}
          onLaunchLiveSession={(targetDoc, startIdx = 0) =>
            setLiveTarget({ document: targetDoc, mode: 'presenter', startPageIndex: startIdx })
          }
          onOpenInEditor={(loadedDeck) => {
            handleDeckLoaded(loadedDeck);
            setActiveWorkspace('editor');
          }}
          onBackToEditor={() => setActiveWorkspace('editor')}
        />
      )}

      {activeWorkspace === 'library' && (
        <LibraryWorkspace
          documents={libraryDocs}
          sessions={liveSessions}
          displayName={profile.displayName}
          onUpdateDisplayName={(name) => {
            const next = { ...profile, displayName: name };
            setProfile(next);
            saveUserStudyProfile(next);
          }}
          onUpsertDocument={handleUpsertLibraryDoc}
          onDeleteDocument={handleDeleteLibraryDoc}
          onLaunchLiveClass={(targetDoc, pageIdx = 0) =>
            setLiveTarget({ document: targetDoc, mode: 'class', startPageIndex: pageIdx })
          }
          onBackToEditor={() => setActiveWorkspace('editor')}
        />
      )}

      {/* Standard Presentation Mode Overlay */}
      {isPresenting && (
        <PresentView
          deck={deck}
          initialSlideId={selectedSlideId ?? undefined}
          onExit={() => setIsPresenting(false)}
        />
      )}

      {/* Full-Screen Live Interactive AI Voice Presenter / Class Room */}
      {liveTarget && (
        <LiveVoiceRoom
          document={liveTarget.document}
          mode={liveTarget.mode}
          initialPageIndex={liveTarget.startPageIndex}
          viewerName={profile.displayName}
          geminiApiKey={profile.geminiApiKey}
          onSessionSaved={handleSaveSession}
          onExit={() => setLiveTarget(null)}
        />
      )}
    </div>
  );
};
