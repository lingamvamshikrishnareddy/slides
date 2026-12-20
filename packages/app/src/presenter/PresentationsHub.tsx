import React, { useRef, useState } from 'react';
import type { Deck } from '@deckforge/doc-model';
import {
  VOICE_PERSONAS,
  type LibraryDocument,
  type LiveSession,
  type PresenterConfig,
  type PresenterPace,
  type PresenterStyle,
  type PresenterTone
} from '@deckforge/ai';
import {
  MODULE_A_MAX_BYTES,
  createLibraryDocumentFromDeck,
  importFilesToLibraryDocument
} from '@deckforge/importers';
import { SlideRenderer } from '@deckforge/renderer';
import {
  UploadCloud,
  Link2,
  MessageCircle,
  Play,
  FolderOpen,
  Trash2,
  LayoutGrid,
  RefreshCw,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Sliders,
  Activity as ActivityIcon,
  Layers,
  Copy,
  KeyRound,
  Volume2
} from 'lucide-react';
import { buildShareLink } from '../state/libraryPersistence.js';

export interface PresentationsHubProps {
  presentations: LibraryDocument[];
  sessions: LiveSession[];
  activeEditorDeck: Deck;
  geminiApiKey?: string;
  onSaveGeminiKey: (key: string) => void;
  onUpsertPresentation: (doc: LibraryDocument) => Promise<void>;
  onDeletePresentation: (id: string) => Promise<void>;
  onLaunchLiveSession: (doc: LibraryDocument, startPageIndex?: number) => void;
  onOpenInEditor: (deck: Deck) => void;
  onBackToEditor: () => void;
}

type DeckWorkspaceTab = 'overview' | 'slides' | 'presenter' | 'activity';

function formatBytes(bytes: number): string {
  if (bytes <= 0) return 'Live Deck';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} min ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} hr ago`;
  return `${Math.floor(diffSec / 86400)} d ago`;
}

export const PresentationsHub: React.FC<PresentationsHubProps> = ({
  presentations,
  sessions,
  activeEditorDeck,
  geminiApiKey,
  onSaveGeminiKey,
  onUpsertPresentation,
  onDeletePresentation,
  onLaunchLiveSession,
  onOpenInEditor,
  onBackToEditor
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<DeckWorkspaceTab>('presenter');
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [keyInput, setKeyInput] = useState(geminiApiKey ?? '');

  // Draft presenter config for active deck workspace
  const selectedDoc = presentations.find((d) => d.id === selectedDeckId) ?? null;
  const [draftConfig, setDraftConfig] = useState<PresenterConfig | null>(null);

  const openDeckWorkspace = (doc: LibraryDocument, tab: DeckWorkspaceTab = 'presenter') => {
    setSelectedDeckId(doc.id);
    setDraftConfig({ ...doc.presenterConfig });
    setWorkspaceTab(tab);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const file = fileList[0]!;
    setErrorMsg(null);

    if (!file.name.toLowerCase().endsWith('.pptx')) {
      setErrorMsg('Please select a PowerPoint (.pptx) file.');
      return;
    }
    if (file.size > MODULE_A_MAX_BYTES) {
      setErrorMsg('File exceeds the 200 MB upload limit.');
      return;
    }

    setUploading(true);
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const doc = await importFilesToLibraryDocument([{ name: file.name, data: buf, mimeType: file.type }], {
        maxBatchBytes: MODULE_A_MAX_BYTES
      });
      await onUpsertPresentation(doc);
      showToast(`"${doc.title}" is ready (${doc.pageCount} slides).`);
    } catch (err) {
      setErrorMsg((err as Error).message || 'Failed to parse .pptx file.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleImportCurrentEditorDeck = async () => {
    const doc = createLibraryDocumentFromDeck(activeEditorDeck, 0, 'deck');
    await onUpsertPresentation(doc);
    openDeckWorkspace(doc, 'presenter');
    showToast(`Added "${doc.title}" from the Slide Editor.`);
  };

  const handleCopyShareLink = async (doc: LibraryDocument) => {
    const { url, portable } = buildShareLink(doc);
    try {
      await navigator.clipboard.writeText(url);
      showToast(
        portable
          ? 'Shareable link copied to clipboard!'
          : 'Share link copied (large media deck opens on this browser).'
      );
    } catch {
      showToast(`Share URL ready: ${url.slice(0, 64)}...`);
    }
  };

  const handleTestVoice = (cfg: PresenterConfig) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast(`Voice "${cfg.voiceId}" selected.`);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const persona = VOICE_PERSONAS.find((v) => v.id === cfg.voiceId) ?? VOICE_PERSONAS[0]!;
      const utter = new SpeechSynthesisUtterance(
        `Hi${cfg.presenterName ? `, I'm ${cfg.presenterName}` : ''}. I'm using the ${persona.name} voice in a ${cfg.tone} tone.`
      );
      utter.pitch = persona.pitch;
      utter.rate = cfg.pace === 'calm' ? persona.baseRate * 0.88 : persona.baseRate;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore in restricted environments
    }
  };

  const handleSavePresenterConfig = async () => {
    if (!selectedDoc || !draftConfig) return;
    const updated: LibraryDocument = {
      ...selectedDoc,
      presenterConfig: draftConfig,
      updatedAt: new Date().toISOString()
    };
    await onUpsertPresentation(updated);
    showToast('Presenter configuration saved! Applies from the next live session.');
  };

  const deckSessions = selectedDoc
    ? sessions.filter((s) => s.documentId === selectedDoc.id)
    : [];

  return (
    <div className="flex-1 flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      {/* Top Bar & Health Indicator */}
      <div className="h-12 px-5 border-b border-slate-800 bg-slate-900/90 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSelectedDeckId(null)}
            className="px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 text-xs font-semibold cursor-pointer"
          >
            Presentations
          </button>
          {selectedDoc && (
            <span className="text-xs text-slate-400 truncate max-w-xs">
              / {selectedDoc.title}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>All systems ready</span>
          </div>

          <button
            type="button"
            onClick={() => setShowKeyModal(true)}
            title="Optional AI API Key (BYOK)"
            aria-label="Configure optional AI key"
            className="p-1.5 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <KeyRound size={14} />
          </button>

          {selectedDoc && (
            <button
              type="button"
              onClick={() => setSelectedDeckId(null)}
              title="All Presentations Grid"
              aria-label="All Presentations Grid"
              className="p-1.5 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <LayoutGrid size={14} />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (selectedDoc) setDraftConfig({ ...selectedDoc.presenterConfig });
              showToast('Refreshed.');
            }}
            title="Refresh"
            aria-label="Refresh presentations"
            className="p-1.5 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <RefreshCw size={14} />
          </button>

          <button
            type="button"
            onClick={onBackToEditor}
            className="flex items-center gap-1.5 px-3 py-1 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-medium cursor-pointer"
          >
            <ArrowLeft size={13} /> Back to Editor
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-6xl mx-auto space-y-6">
          {!selectedDoc ? (
            <>
              {/* Hero & PPTX Upload Zone (Fig 1) */}
              <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/40 p-6 lg:p-8 shadow-2xl">
                <div className="text-[11px] font-semibold uppercase tracking-widest text-indigo-400 mb-1">
                  Deckforge AI Present
                </div>
                <h1 className="text-2xl lg:text-3xl font-bold text-white tracking-tight">
                  An AI presenter your{' '}
                  <span className="text-indigo-400">clients can talk to.</span>
                </h1>
                <p className="text-sm text-slate-400 mt-2 max-w-2xl">
                  Upload a presentation or use your current Deckforge slides. It is presented live in a natural voice, and viewers can interrupt and ask questions at any time.
                </p>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6 items-stretch">
                  {/* Left: 3-Step Guide */}
                  <div className="lg:col-span-6 space-y-3">
                    {[
                      {
                        icon: <UploadCloud size={16} className="text-indigo-400" />,
                        title: '1. Upload a deck',
                        desc: 'Your PowerPoint (.pptx) or Deckforge project. Ready in seconds.'
                      },
                      {
                        icon: <Link2 size={16} className="text-indigo-400" />,
                        title: '2. Share a link',
                        desc: 'Send it to a client or rehearse yourself.'
                      },
                      {
                        icon: <MessageCircle size={16} className="text-indigo-400" />,
                        title: '3. It presents and answers',
                        desc: 'Out loud, slide by slide, grounded strictly in the deck.'
                      }
                    ].map((step) => (
                      <div
                        key={step.title}
                        className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80"
                      >
                        <div className="p-2 rounded-lg bg-indigo-500/15 border border-indigo-500/25 shrink-0">
                          {step.icon}
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-white">{step.title}</div>
                          <div className="text-xs text-slate-400 mt-0.5">{step.desc}</div>
                        </div>
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() => void handleImportCurrentEditorDeck()}
                      className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-md"
                    >
                      <Play size={14} fill="currentColor" />
                      Present Current Editor Deck ({activeEditorDeck.title})
                    </button>
                  </div>

                  {/* Right: Drag-and-Drop .pptx Dropzone */}
                  <div className="lg:col-span-6 flex">
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Drop a PowerPoint presentation here or click to browse"
                      onClick={() => fileInputRef.current?.click()}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          fileInputRef.current?.click();
                        }
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragging(false);
                        void handleUploadFiles(e.dataTransfer.files);
                      }}
                      className={`flex-1 rounded-xl border-2 border-dashed flex flex-col items-center justify-center p-8 text-center transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                        isDragging
                          ? 'border-indigo-400 bg-indigo-500/10'
                          : 'border-slate-700 hover:border-indigo-500/70 bg-slate-950/50'
                      }`}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pptx"
                        className="hidden"
                        onChange={(e) => void handleUploadFiles(e.target.files)}
                      />
                      <div className="w-12 h-12 rounded-full bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300 mb-3">
                        <UploadCloud size={22} />
                      </div>
                      <div className="text-sm font-semibold text-white">
                        {uploading ? 'Parsing presentation...' : 'Drop a presentation here, or click to browse'}
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                        PowerPoint (.pptx) only · up to 200 MB
                      </div>
                    </div>
                  </div>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="mt-4 px-4 py-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-red-200 text-xs"
                  >
                    {errorMsg}
                  </div>
                )}
              </section>

              {/* Your Presentations Grid (Fig 2) */}
              <section>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h2 className="text-base font-semibold text-white">Your presentations</h2>
                    <p className="text-xs text-slate-400">
                      Open one to rehearse it, configure the AI presenter, share a client link, or review activity.
                    </p>
                  </div>
                </div>

                {presentations.length === 0 ? (
                  <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-10 text-center text-xs text-slate-400">
                    No presentations uploaded yet. Drop a `.pptx` file above or click{' '}
                    <span className="text-indigo-300 font-medium">Present Current Editor Deck</span>.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {presentations.map((doc) => {
                      const coverSlide = doc.deck?.slideOrder[0]
                        ? doc.deck.slides[doc.deck.slideOrder[0]!]
                        : undefined;
                      const thumbScale = 280 / 960;

                      return (
                        <div
                          key={doc.id}
                          className="rounded-xl border border-slate-800 bg-slate-900/90 overflow-hidden flex flex-col shadow-lg hover:border-slate-700 transition"
                        >
                          {/* Cover Preview */}
                          <div className="relative h-40 bg-slate-950 flex items-center justify-center overflow-hidden border-b border-slate-800">
                            {coverSlide && doc.deck ? (
                              <div
                                style={{
                                  width: '280px',
                                  height: `${Math.round(540 * thumbScale)}px`,
                                  overflow: 'hidden',
                                  borderRadius: '4px'
                                }}
                              >
                                <SlideRenderer
                                  slide={coverSlide}
                                  theme={doc.deck.theme}
                                  mode="thumb"
                                  scale={thumbScale}
                                />
                              </div>
                            ) : (
                              <div className="p-4 text-center">
                                <FileText size={28} className="mx-auto text-slate-500 mb-2" />
                                <div className="text-xs font-medium text-slate-300 line-clamp-2">
                                  {doc.title}
                                </div>
                              </div>
                            )}

                            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
                              {doc.status === 'ready' ? 'Ready' : doc.status}
                            </span>
                            <span className="absolute bottom-2 right-2.5 px-2 py-0.5 rounded bg-slate-950/85 border border-slate-700 text-[10px] font-mono text-slate-200">
                              {doc.pageCount}
                            </span>
                          </div>

                          {/* Metadata & Actions */}
                          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                            <div>
                              <h3 className="text-sm font-semibold text-white truncate">
                                {doc.title}
                              </h3>
                              <div className="text-[11px] text-slate-400 mt-1">
                                {doc.pageCount} slides · {doc.sourceType.toUpperCase()} ·{' '}
                                {formatBytes(doc.fileSize)} · {formatRelativeTime(doc.updatedAt)}
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => onLaunchLiveSession(doc, 0)}
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
                                >
                                  <Play size={12} fill="currentColor" /> Present
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openDeckWorkspace(doc, 'presenter')}
                                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 font-medium cursor-pointer"
                                >
                                  <FolderOpen size={12} /> Open
                                </button>
                              </div>

                              <button
                                type="button"
                                aria-label={`Delete ${doc.title}`}
                                onClick={() => setPendingDeleteId(doc.id)}
                                className="p-1.5 rounded-lg hover:bg-red-500/20 text-slate-400 hover:text-red-300 cursor-pointer"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          ) : (
            /* Deck Workspace (Figs 3 & 4) */
            <section className="space-y-6">
              {/* Sub-Navigation Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-1" role="tablist" aria-label="Deck workspace tabs">
                  {(
                    [
                      { id: 'overview', label: 'Overview', icon: <FileText size={14} /> },
                      {
                        id: 'slides',
                        label: `Slides (${selectedDoc.pageCount})`,
                        icon: <Layers size={14} />
                      },
                      { id: 'presenter', label: 'Presenter', icon: <Sliders size={14} /> },
                      { id: 'activity', label: 'Activity', icon: <ActivityIcon size={14} /> }
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      role="tab"
                      aria-selected={workspaceTab === t.id}
                      type="button"
                      onClick={() => setWorkspaceTab(t.id)}
                      className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition ${
                        workspaceTab === t.id
                          ? 'bg-indigo-600/25 text-indigo-200 border border-indigo-400/40'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                      }`}
                    >
                      {t.icon}
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyShareLink(selectedDoc)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 font-medium cursor-pointer"
                  >
                    <Copy size={13} /> Share link
                  </button>
                  <button
                    type="button"
                    onClick={() => onLaunchLiveSession(selectedDoc, 0)}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Play size={13} fill="currentColor" /> Present live
                  </button>
                </div>
              </div>

              {/* Overview Tab */}
              {workspaceTab === 'overview' && (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h2 className="text-xl font-bold text-white">{selectedDoc.title}</h2>
                      <p className="text-xs text-slate-400 mt-1">
                        {selectedDoc.pageCount} slides · {selectedDoc.topics.length} extracted topics ·{' '}
                        {selectedDoc.questions.length} Q&A prompts · Voice:{' '}
                        <span className="text-indigo-300 font-medium">
                          {selectedDoc.presenterConfig.voiceId}
                        </span>
                      </p>
                    </div>
                    {selectedDoc.deck && (
                      <button
                        type="button"
                        onClick={() => onOpenInEditor(selectedDoc.deck!)}
                        className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-white font-medium cursor-pointer"
                      >
                        Edit in Slide Editor
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                    {selectedDoc.topics.map((topic) => (
                      <div
                        key={topic.id}
                        className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800"
                      >
                        <div className="text-xs font-semibold text-white">{topic.title}</div>
                        <div className="text-xs text-slate-400 mt-1">{topic.summary}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Slides Tab */}
              {workspaceTab === 'slides' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {selectedDoc.pages.map((page, idx) => {
                    const slide = selectedDoc.deck?.slideOrder[idx]
                      ? selectedDoc.deck.slides[selectedDoc.deck.slideOrder[idx]!]
                      : undefined;
                    const scale = 280 / 960;

                    return (
                      <div
                        key={page.pageNumber}
                        className="rounded-xl border border-slate-800 bg-slate-900/80 overflow-hidden flex flex-col"
                      >
                        <div className="bg-slate-950 p-3 flex items-center justify-center border-b border-slate-800">
                          {slide && selectedDoc.deck ? (
                            <div
                              style={{
                                width: '280px',
                                height: `${Math.round(540 * scale)}px`,
                                overflow: 'hidden'
                              }}
                            >
                              <SlideRenderer
                                slide={slide}
                                theme={selectedDoc.deck.theme}
                                mode="thumb"
                                scale={scale}
                              />
                            </div>
                          ) : (
                            <div className="h-36 flex items-center justify-center text-xs text-slate-400">
                              {page.title}
                            </div>
                          )}
                        </div>
                        <div className="p-3 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {page.pageNumber}. {page.title}
                            </div>
                            {page.notes && (
                              <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                Notes: {page.notes}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onLaunchLiveSession(selectedDoc, idx)}
                            className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold cursor-pointer shrink-0"
                          >
                            Start here
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Presenter Configuration Studio Tab (Figs 3 & 4) */}
              {workspaceTab === 'presenter' && draftConfig && (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-6">
                  <div>
                    <h2 className="text-base font-bold text-white">AI presenter</h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Who presents this deck and how they sound. Changes apply from the next session.
                    </p>
                  </div>

                  {/* Presenter Name */}
                  <div className="max-w-md space-y-1.5">
                    <label
                      htmlFor="presenter-name-input"
                      className="block text-xs font-semibold text-slate-200"
                    >
                      Presenter&apos;s name <span className="text-slate-500 font-normal">(optional)</span>
                    </label>
                    <input
                      id="presenter-name-input"
                      type="text"
                      placeholder="e.g. Riya"
                      value={draftConfig.presenterName}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, presenterName: e.target.value })
                      }
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-400"
                    />
                    <p className="text-[11px] text-slate-500">
                      Said once when the presenter greets the client.
                    </p>
                  </div>

                  {/* 8 Voice Personas (4x2 Grid) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-slate-200">Voice</div>
                        <div className="text-[11px] text-slate-500">
                          The same voice for the whole session.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTestVoice(draftConfig)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 cursor-pointer"
                      >
                        <Volume2 size={13} /> Test voice
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {VOICE_PERSONAS.map((v) => {
                        const selected = draftConfig.voiceId === v.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => setDraftConfig({ ...draftConfig, voiceId: v.id })}
                            className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                              selected
                                ? 'bg-indigo-500/15 border-indigo-400 ring-1 ring-indigo-400/50'
                                : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                                  selected ? 'border-indigo-400 bg-indigo-500' : 'border-slate-600'
                                }`}
                              />
                              <span className="text-xs font-semibold text-white">{v.name}</span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-1">{v.description}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Tone (4 Options) */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-200">Tone</div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {(
                        [
                          {
                            id: 'friendly',
                            label: 'Friendly',
                            desc: 'Warm and easy. Talk to them like a person they would enjoy a meeting with, not a salesperson reading a script.'
                          },
                          {
                            id: 'professional',
                            label: 'Professional',
                            desc: 'Composed and consultative. Courteous, unhurried and precise — a trusted advisor, never stiff.'
                          },
                          {
                            id: 'energetic',
                            label: 'Energetic',
                            desc: 'Lively and confident about the ideas, but never loud, never hype. Energy comes from conviction, not volume.'
                          },
                          {
                            id: 'calm',
                            label: 'Calm',
                            desc: 'Gentle and reassuring. You listen more than you talk and never rush someone who is thinking.'
                          }
                        ] as Array<{ id: PresenterTone; label: string; desc: string }>
                      ).map((t) => {
                        const selected = draftConfig.tone === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setDraftConfig({ ...draftConfig, tone: t.id })}
                            className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                              selected
                                ? 'bg-indigo-500/15 border-indigo-400 ring-1 ring-indigo-400/50'
                                : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <div className="text-xs font-semibold text-white">{t.label}</div>
                            <div className="text-[11px] text-slate-400 mt-1">{t.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Style (2 Options) */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-200">Style</div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {(
                        [
                          {
                            id: 'conversation',
                            label: 'Conversation',
                            desc: 'Checks in after each slide and waits for people before moving on.'
                          },
                          {
                            id: 'keynote',
                            label: 'Keynote',
                            desc: 'Presents slide after slide; people interrupt whenever they want.'
                          }
                        ] as Array<{ id: PresenterStyle; label: string; desc: string }>
                      ).map((s) => {
                        const selected = draftConfig.style === s.id;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setDraftConfig({ ...draftConfig, style: s.id })}
                            className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                              selected
                                ? 'bg-indigo-500/15 border-indigo-400 ring-1 ring-indigo-400/50'
                                : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <div className="text-xs font-semibold text-white">{s.label}</div>
                            <div className="text-[11px] text-slate-400 mt-1">{s.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Pace (2 Options) */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-200">Pace</div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {(
                        [
                          {
                            id: 'calm',
                            label: 'Calm',
                            desc: 'Speak slowly — a little slower than normal conversation — with a clear pause after every sentence and a longer one between ideas.'
                          },
                          {
                            id: 'normal',
                            label: 'Normal',
                            desc: 'Speak at a relaxed, natural conversational pace with short pauses after each sentence.'
                          }
                        ] as Array<{ id: PresenterPace; label: string; desc: string }>
                      ).map((p) => {
                        const selected = draftConfig.pace === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setDraftConfig({ ...draftConfig, pace: p.id })}
                            className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                              selected
                                ? 'bg-indigo-500/15 border-indigo-400 ring-1 ring-indigo-400/50'
                                : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <div className="text-xs font-semibold text-white">{p.label}</div>
                            <div className="text-[11px] text-slate-400 mt-1">{p.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => void handleSavePresenterConfig()}
                      className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer shadow"
                    >
                      Save presenter
                    </button>
                  </div>
                </div>
              )}

              {/* Activity Tab */}
              {workspaceTab === 'activity' && (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
                  <h2 className="text-base font-bold text-white">Viewer Activity & Q&A Logs</h2>
                  {deckSessions.length === 0 ? (
                    <div className="text-xs text-slate-400 py-8 text-center">
                      No live sessions recorded yet for this presentation. Click{' '}
                      <span className="text-indigo-300 font-medium">Present live</span> to run a session.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {deckSessions.map((sess) => (
                        <div
                          key={sess.sessionId}
                          className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-white">
                              {sess.viewerName} · {sess.mode === 'presenter' ? 'AI Presenter' : 'Live Class'}
                            </span>
                            <span className="text-slate-400">
                              {sess.durationSec}s · Reached page {sess.currentPage} ·{' '}
                              {formatRelativeTime(sess.startedAt)}
                            </span>
                          </div>
                          {sess.questionsAsked.length > 0 && (
                            <div className="text-xs text-indigo-300">
                              Questions ({sess.questionsAsked.length}): {sess.questionsAsked.join(' | ')}
                            </div>
                          )}
                          {sess.comprehensionEvents.length > 0 && (
                            <div className="text-[11px] text-slate-400">
                              Events: {sess.comprehensionEvents.map((e) => `${e.type} (p.${e.pageNumber})`).join(', ')}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {pendingDeleteId && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 max-w-sm w-full space-y-4">
            <h3 className="text-sm font-bold text-white">Delete presentation?</h3>
            <p className="text-xs text-slate-400">
              This removes the presentation and its AI presenter configuration from your local shelf.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteId(null)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = pendingDeleteId;
                  setPendingDeleteId(null);
                  if (selectedDeckId === id) setSelectedDeckId(null);
                  void onDeletePresentation(id);
                  showToast('Presentation deleted.');
                }}
                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs text-white font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Optional Gemini BYOK Settings Modal */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 max-w-md w-full space-y-4">
            <h3 className="text-sm font-bold text-white">Optional Gemini API Key (BYOK)</h3>
            <p className="text-xs text-slate-400">
              Deckforge runs grounded narration and Q&A offline by default. Optionally add your own Gemini API key (stored only in your browser&apos;s localStorage) for LLM-enhanced Q&A synthesis.
            </p>
            <input
              type="password"
              placeholder="AIza..."
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowKeyModal(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveGeminiKey(keyInput.trim());
                  setShowKeyModal(false);
                  showToast('Saved AI key locally.');
                }}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 text-xs text-white font-semibold cursor-pointer"
              >
                Save key
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-lg bg-emerald-950 border border-emerald-500/40 text-emerald-200 text-xs flex items-center gap-2 shadow-xl"
        >
          <CheckCircle2 size={14} className="text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};
