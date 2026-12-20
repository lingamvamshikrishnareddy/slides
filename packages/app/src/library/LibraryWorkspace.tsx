import React, { useRef, useState } from 'react';
import {
  generatePracticeQuiz,
  type LibraryDocument,
  type LiveSession,
  type PracticeQuestion
} from '@deckforge/ai';
import {
  MODULE_B_MAX_BYTES,
  MODULE_B_MAX_FILES,
  importFilesToLibraryDocument,
  importPastedTextToLibraryDocument,
  type RawDocumentInput
} from '@deckforge/importers';
import {
  BookOpen,
  ClipboardCheck,
  TrendingUp,
  Activity as ActivityIcon,
  Upload,
  Lightbulb,
  HelpCircle,
  Play,
  Share2,
  Trash2,
  ZoomIn,
  ZoomOut,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Sparkles
} from 'lucide-react';
import { PageStagePreview } from '../presenter/PageStagePreview.js';
import { buildShareLink } from '../state/libraryPersistence.js';

export interface LibraryWorkspaceProps {
  documents: LibraryDocument[];
  sessions: LiveSession[];
  displayName: string;
  onUpdateDisplayName: (name: string) => void;
  onUpsertDocument: (doc: LibraryDocument) => Promise<void>;
  onDeleteDocument: (id: string) => Promise<void>;
  onLaunchLiveClass: (doc: LibraryDocument, pageIndex?: number) => void;
  onBackToEditor: () => void;
}

type SidebarSection = 'library' | 'practice' | 'progress' | 'activity';
type InputMode = 'upload' | 'paste';
type DocTab = 'read' | 'topics' | 'questions' | 'activity';

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} min ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} hr ago`;
  return `${Math.floor(diffSec / 86400)} d ago`;
}

export const LibraryWorkspace: React.FC<LibraryWorkspaceProps> = ({
  documents,
  sessions,
  displayName,
  onUpdateDisplayName,
  onUpsertDocument,
  onDeleteDocument,
  onLaunchLiveClass,
  onBackToEditor
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [sidebar, setSidebar] = useState<SidebarSection>('library');
  const [inputMode, setInputMode] = useState<InputMode>('upload');
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const [pastedText, setPastedText] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isIngesting, setIsIngesting] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [docTab, setDocTab] = useState<DocTab>('read');
  const [readerZoom, setReaderZoom] = useState(1);
  const [expandedQuestionIds, setExpandedQuestionIds] = useState<Record<string, boolean>>({});

  // Practice Quiz state
  const [practiceDocId, setPracticeDocId] = useState<string | null>(null);
  const [quizQuestions, setQuizQuestions] = useState<PracticeQuestion[]>([]);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const activeDoc = documents.find((d) => d.id === activeDocId) ?? null;

  const handleStageFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    const arr = Array.from(fileList);
    if (arr.length > MODULE_B_MAX_FILES) {
      setErrorMsg(`Maximum ${MODULE_B_MAX_FILES} files per batch.`);
      return;
    }
    const total = arr.reduce((acc, f) => acc + f.size, 0);
    if (total > MODULE_B_MAX_BYTES) {
      setErrorMsg('Batch exceeds the 25 MB limit.');
      return;
    }
    setStagedFiles(arr);
  };

  const handleStartStudying = async () => {
    setErrorMsg(null);
    setBannerMsg(null);
    setIsIngesting(true);

    try {
      let created: LibraryDocument;
      if (inputMode === 'paste') {
        created = importPastedTextToLibraryDocument(pastedText, customTitle);
        setPastedText('');
      } else {
        if (stagedFiles.length === 0) {
          setErrorMsg('Please select a file first.');
          setIsIngesting(false);
          return;
        }
        const inputs: RawDocumentInput[] = await Promise.all(
          stagedFiles.map(async (f) => ({
            name: f.name,
            data: new Uint8Array(await f.arrayBuffer()),
            mimeType: f.type
          }))
        );
        created = await importFilesToLibraryDocument(inputs, {
          customTitle,
          maxBatchBytes: MODULE_B_MAX_BYTES
        });
        setStagedFiles([]);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }

      setCustomTitle('');
      await onUpsertDocument(created);
      setBannerMsg(`"${created.title}" is on your shelf. Ready to study.`);
    } catch (err) {
      setErrorMsg((err as Error).message || 'Could not process document.');
    } finally {
      setIsIngesting(false);
    }
  };

  const startPracticeForDoc = (doc: LibraryDocument) => {
    const quiz = generatePracticeQuiz(doc.pages, doc.topics);
    setPracticeDocId(doc.id);
    setQuizQuestions(quiz);
    setSelectedAnswers({});
    setQuizSubmitted(false);
    setActiveDocId(null);
    setSidebar('practice');
  };

  const handleSubmitQuiz = async () => {
    setQuizSubmitted(true);
    if (!practiceDocId || quizQuestions.length === 0) return;
    const correct = quizQuestions.filter((q) => selectedAnswers[q.id] === q.correctIndex).length;
    const scorePct = Math.round((correct / quizQuestions.length) * 100);
    const targetDoc = documents.find((d) => d.id === practiceDocId);
    if (targetDoc) {
      await onUpsertDocument({
        ...targetDoc,
        progressPercent: Math.max(targetDoc.progressPercent, scorePct),
        lastStudiedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    }
  };

  const handleShareDoc = async (doc: LibraryDocument) => {
    const { url } = buildShareLink(doc);
    try {
      await navigator.clipboard.writeText(url);
      setBannerMsg(`Share link copied for "${doc.title}".`);
    } catch {
      setBannerMsg(`Share link ready: ${url.slice(0, 60)}...`);
    }
  };

  const stagedBytes = stagedFiles.reduce((acc, f) => acc + f.size, 0);

  return (
    <div className="flex-1 flex bg-slate-950 text-slate-100 overflow-hidden">
      {/* Persistent Left Sidebar (Fig 5) */}
      <aside
        aria-label="Library navigation"
        className="w-56 border-r border-slate-800/90 bg-slate-950 flex flex-col justify-between p-4 shrink-0"
      >
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
              <BookOpen size={16} />
            </div>
            <div>
              <div className="text-sm font-bold text-white leading-tight">Study Shelf</div>
              <div className="text-[10px] text-slate-400">your AI study companion</div>
            </div>
          </div>

          <nav className="space-y-1">
            {(
              [
                { id: 'library', label: 'Library', icon: <BookOpen size={15} /> },
                { id: 'practice', label: 'Practice', icon: <ClipboardCheck size={15} /> },
                { id: 'progress', label: 'Progress', icon: <TrendingUp size={15} /> },
                { id: 'activity', label: 'Activity', icon: <ActivityIcon size={15} /> }
              ] as const
            ).map((item) => {
              const active = sidebar === item.id && !activeDoc;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveDocId(null);
                    setSidebar(item.id);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                    active
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3">
          <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 text-[11px] text-slate-400 italic">
            &ldquo;Small steps every day.&rdquo;
          </div>
          <button
            type="button"
            onClick={onBackToEditor}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-xs text-slate-300 cursor-pointer"
          >
            <ArrowLeft size={13} /> Back to Editor
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Greeting Bar */}
        <header className="h-12 px-6 border-b border-slate-800 bg-slate-900/60 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span>Welcome,</span>
            <input
              type="text"
              aria-label="Your display name"
              value={displayName}
              onChange={(e) => onUpdateDisplayName(e.target.value)}
              className="bg-transparent border-b border-transparent hover:border-slate-700 focus:border-emerald-400 focus:outline-none text-white font-semibold w-32 px-1"
            />
          </div>
          <div className="text-[11px] text-slate-400">
            {documents.length} item{documents.length === 1 ? '' : 's'} on shelf
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-5xl mx-auto space-y-6">
            {/* Document Workspace (Fig 9) */}
            {activeDoc ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <button
                        type="button"
                        onClick={() => setActiveDocId(null)}
                        className="text-xs text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowLeft size={13} /> Shelf
                      </button>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-semibold">
                        Ready to study
                      </span>
                      <span className="text-[11px] text-slate-400 uppercase font-mono">
                        {activeDoc.sourceType} · {activeDoc.pageCount}{' '}
                        {activeDoc.pageCount === 1 ? 'page' : 'pages'}
                      </span>
                    </div>
                    <h1 className="text-2xl font-bold text-white">{activeDoc.title}</h1>
                    <p className="text-xs text-slate-400 mt-1">
                      {activeDoc.topics.length} topics and {activeDoc.questions.length} questions — every word of your notes is kept below.
                    </p>
                  </div>

                  {/* Top-Right Action Cluster */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onLaunchLiveClass(activeDoc, 0)}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
                    >
                      <Play size={13} fill="currentColor" /> Start live class
                    </button>
                    <button
                      type="button"
                      onClick={() => startPracticeForDoc(activeDoc)}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-200 font-semibold text-xs cursor-pointer"
                    >
                      <ClipboardCheck size={13} /> Practise
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleShareDoc(activeDoc)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium cursor-pointer"
                    >
                      <Share2 size={13} /> Share
                    </button>
                  </div>
                </div>

                {/* Sub-Tabs */}
                <div className="flex items-center gap-2 border-b border-slate-800 pb-3" role="tablist">
                  {(
                    [
                      { id: 'read', label: `Read`, count: activeDoc.pageCount, icon: <BookOpen size={13} /> },
                      { id: 'topics', label: `Topics`, count: activeDoc.topics.length, icon: <Lightbulb size={13} /> },
                      { id: 'questions', label: `Questions`, count: activeDoc.questions.length, icon: <HelpCircle size={13} /> },
                      {
                        id: 'activity',
                        label: `Activity`,
                        count: sessions.filter((s) => s.documentId === activeDoc.id).length,
                        icon: <ActivityIcon size={13} />
                      }
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={docTab === t.id}
                      onClick={() => setDocTab(t.id)}
                      className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                        docTab === t.id
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'text-slate-400 hover:text-white hover:bg-slate-900'
                      }`}
                    >
                      {t.icon}
                      <span>{t.label}</span>
                      <span className="px-1.5 py-0.2 rounded bg-slate-800 text-[10px] font-mono">
                        {t.count}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Read Tab with Zoom Controls */}
                {docTab === 'read' && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 w-fit">
                      <button
                        type="button"
                        aria-label="Zoom out reader"
                        onClick={() => setReaderZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(1))))}
                        className="p-1 rounded hover:bg-slate-800 text-slate-300 cursor-pointer"
                      >
                        <ZoomOut size={14} />
                      </button>
                      <span className="text-xs font-mono text-slate-200 w-12 text-center">
                        {Math.round(readerZoom * 100)}%
                      </span>
                      <button
                        type="button"
                        aria-label="Zoom in reader"
                        onClick={() => setReaderZoom((z) => Math.min(1.6, Number((z + 0.1).toFixed(1))))}
                        className="p-1 rounded hover:bg-slate-800 text-slate-300 cursor-pointer"
                      >
                        <ZoomIn size={14} />
                      </button>
                    </div>

                    <div className="space-y-6 flex flex-col items-center py-2">
                      {activeDoc.pages.map((p) => (
                        <PageStagePreview
                          key={p.pageNumber}
                          document={activeDoc}
                          page={p}
                          width={Math.round(680 * readerZoom)}
                          mode="export"
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Topics Tab */}
                {docTab === 'topics' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {activeDoc.topics.map((topic) => (
                      <div
                        key={topic.id}
                        className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold text-white">{topic.title}</h3>
                          <button
                            type="button"
                            onClick={() => onLaunchLiveClass(activeDoc, (topic.pageNumbers[0] ?? 1) - 1)}
                            className="text-[11px] text-emerald-400 hover:underline cursor-pointer"
                          >
                            Teach page {topic.pageNumbers[0] ?? 1} →
                          </button>
                        </div>
                        <p className="text-xs text-slate-300">{topic.summary}</p>
                        {topic.keyPoints.length > 0 && (
                          <ul className="text-xs text-slate-400 list-disc pl-4 space-y-1">
                            {topic.keyPoints.map((kp, i) => (
                              <li key={i}>{kp}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Questions Tab */}
                {docTab === 'questions' && (
                  <div className="space-y-3">
                    {activeDoc.questions.map((q) => {
                      const open = Boolean(expandedQuestionIds[q.id]);
                      return (
                        <div
                          key={q.id}
                          className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <span className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
                                {q.source === 'detected' ? 'From document' : 'Study prompt'} · Page {q.pageNumber}
                              </span>
                              <div className="text-sm font-medium text-white mt-0.5">{q.question}</div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedQuestionIds((prev) => ({ ...prev, [q.id]: !open }))
                              }
                              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer shrink-0"
                            >
                              {open ? 'Hide answer' : 'Show answer'}
                            </button>
                          </div>
                          {open && (
                            <div className="pt-2 border-t border-slate-800 text-xs text-slate-300 leading-relaxed">
                              {q.answer}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Document Activity Tab */}
                {docTab === 'activity' && (
                  <div className="space-y-3">
                    {sessions.filter((s) => s.documentId === activeDoc.id).length === 0 ? (
                      <div className="text-xs text-slate-400 py-8 text-center">
                        No live class sessions yet. Click <span className="text-emerald-300">Start live class</span> to begin.
                      </div>
                    ) : (
                      sessions
                        .filter((s) => s.documentId === activeDoc.id)
                        .map((sess) => (
                          <div
                            key={sess.sessionId}
                            className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 text-xs space-y-1.5"
                          >
                            <div className="flex justify-between font-semibold text-white">
                              <span>Session · {sess.durationSec}s</span>
                              <span className="text-slate-400">{formatRelativeTime(sess.startedAt)}</span>
                            </div>
                            <div className="text-slate-400">
                              Reached page {sess.currentPage} · {sess.questionsAsked.length} questions ·{' '}
                              {sess.comprehensionEvents.length} comprehension signals
                            </div>
                          </div>
                        ))
                    )}
                  </div>
                )}
              </div>
            ) : sidebar === 'library' ? (
              /* Library Home (Figs 5, 6, 7, 8) */
              <>
                <section className="rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/35 p-6 lg:p-7 shadow-xl">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className="lg:col-span-6 space-y-4">
                      <div className="text-[11px] font-semibold uppercase tracking-widest text-emerald-400">
                        Library
                      </div>
                      <h1 className="text-2xl lg:text-3xl font-bold text-white leading-tight">
                        What are we studying today?
                      </h1>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Bring your own material. Deckforge reads all of it and walks through it with you, one step at a time.
                      </p>

                      <div className="space-y-2.5 pt-1 text-xs text-slate-300">
                        <div className="flex items-center gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold text-[11px]">
                            1
                          </span>
                          <span>Add your notes, slides, or a question paper</span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold text-[11px]">
                            2
                          </span>
                          <span>Read it, with every question answered</span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold text-[11px]">
                            3
                          </span>
                          <span>Ask your AI tutor, then practise</span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Dual-Mode Upload / Paste Card */}
                    <div className="lg:col-span-6 space-y-3">
                      <div className="inline-flex rounded-lg bg-slate-950 p-1 border border-slate-800">
                        <button
                          type="button"
                          onClick={() => setInputMode('upload')}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                            inputMode === 'upload'
                              ? 'bg-slate-800 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Upload a file
                        </button>
                        <button
                          type="button"
                          onClick={() => setInputMode('paste')}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                            inputMode === 'paste'
                              ? 'bg-slate-800 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Paste text
                        </button>
                      </div>

                      {inputMode === 'upload' ? (
                        <div
                          role="button"
                          tabIndex={0}
                          aria-label="Drop notes or files here or tap to choose"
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
                            handleStageFiles(e.dataTransfer.files);
                          }}
                          className={`rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition ${
                            stagedFiles.length > 0
                              ? 'border-amber-400/70 bg-amber-500/5'
                              : isDragging
                              ? 'border-emerald-400 bg-emerald-500/10'
                              : 'border-slate-700 hover:border-emerald-500/60 bg-slate-950/50'
                          }`}
                        >
                          <input
                            ref={fileInputRef}
                            type="file"
                            multiple
                            accept=".pdf,.docx,.pptx,.txt,.md,image/*"
                            className="hidden"
                            onChange={(e) => handleStageFiles(e.target.files)}
                          />
                          <div className="w-10 h-10 rounded-full bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300 mx-auto mb-2.5">
                            <Upload size={18} />
                          </div>
                          {stagedFiles.length > 0 ? (
                            <div>
                              <div className="text-xs font-semibold text-white truncate">
                                {stagedFiles.length === 1
                                  ? stagedFiles[0]!.name
                                  : `${stagedFiles.length} files selected`}
                              </div>
                              <div className="text-[11px] text-slate-400 mt-1">
                                {(stagedBytes / (1024 * 1024)).toFixed(1)} MB · tap to change
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div className="text-xs font-semibold text-white">
                                Drop your notes here, or tap to choose
                              </div>
                              <div className="text-[11px] text-slate-400 mt-1">
                                PDF, Word, PowerPoint, text, Markdown, or photos (up to 20 at once) · up to 25 MB
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <textarea
                          rows={5}
                          aria-label="Paste study notes or text"
                          placeholder="Paste your chapter notes, outline, or Q&A text here..."
                          value={pastedText}
                          onChange={(e) => setPastedText(e.target.value)}
                          className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                        />
                      )}

                      {/* Optional Custom Title + Start Studying CTA (Fig 6) */}
                      {(stagedFiles.length > 0 || (inputMode === 'paste' && pastedText.trim().length > 0)) && (
                        <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center pt-1">
                          <input
                            type="text"
                            aria-label="Optional custom title"
                            placeholder="e.g. Physics - Chapter 3: Motion"
                            value={customTitle}
                            onChange={(e) => setCustomTitle(e.target.value)}
                            className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                          />
                          <button
                            type="button"
                            disabled={isIngesting}
                            onClick={() => void handleStartStudying()}
                            className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-semibold text-xs cursor-pointer shrink-0"
                          >
                            <Sparkles size={13} />
                            <span>{isIngesting ? 'Processing...' : 'Start studying'}</span>
                          </button>
                        </div>
                      )}

                      {bannerMsg && (
                        <div
                          role="status"
                          className="px-3.5 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs flex items-center gap-2"
                        >
                          <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                          <span>{bannerMsg}</span>
                        </div>
                      )}

                      {errorMsg && (
                        <div
                          role="alert"
                          className="px-3.5 py-2 rounded-lg bg-red-500/15 border border-red-500/40 text-red-200 text-xs"
                        >
                          {errorMsg}
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                {/* Your Shelf (Figs 7 & 8) */}
                <section className="space-y-3">
                  <div>
                    <h2 className="text-base font-semibold text-white">Your shelf</h2>
                    <p className="text-xs text-slate-400">
                      Everything you&apos;ve added. Only you can see it.
                    </p>
                  </div>

                  {documents.length === 0 ? (
                    <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-12 text-center space-y-3">
                      {/* Custom Open-Book Vector Illustration */}
                      <svg
                        width="56"
                        height="44"
                        viewBox="0 0 56 44"
                        className="mx-auto text-emerald-400"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M28 10C22 6 12 6 4 8V36C12 34 22 34 28 38C34 34 44 34 52 36V8C44 6 34 6 28 10Z"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinejoin="round"
                        />
                        <path d="M28 10V38" stroke="currentColor" strokeWidth="2" />
                        <path d="M10 16H21M10 22H21M35 16H46M35 22H46" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" />
                      </svg>
                      <div className="text-sm font-semibold text-white">Your shelf is empty</div>
                      <p className="text-xs text-slate-400 max-w-md mx-auto">
                        Add a chapter, your class notes, slides, or last year&apos;s question paper. Deckforge keeps every word, finds topics and questions, and explains them step by step.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {documents.map((doc) => (
                        <div
                          key={doc.id}
                          className="rounded-xl border border-slate-800 bg-slate-900/90 border-l-4 border-l-emerald-400 p-4 flex flex-col justify-between gap-4 shadow-lg"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1.5 min-w-0">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-semibold">
                                ● Ready to study
                              </span>
                              <h3 className="text-sm font-bold text-white line-clamp-2">
                                {doc.title}
                              </h3>
                              <div className="text-[11px] text-slate-400">
                                {doc.sourceType.toUpperCase()} · {doc.pageCount}{' '}
                                {doc.pageCount === 1 ? 'page' : 'pages'} · {doc.questions.length}{' '}
                                questions · {doc.topics.length} topics
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {formatRelativeTime(doc.updatedAt)}
                              </div>
                            </div>

                            <div
                              title={`${doc.progressPercent}% mastery`}
                              className="w-10 h-10 rounded-full border-2 border-slate-700 flex items-center justify-center text-[10px] font-mono text-emerald-300 shrink-0"
                            >
                              {doc.progressPercent > 0 ? `${doc.progressPercent}%` : '—'}
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveDocId(doc.id);
                                setDocTab('read');
                              }}
                              className="flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                            >
                              <span>Open</span>
                              <ArrowRight size={13} />
                            </button>

                            <button
                              type="button"
                              aria-label={`Delete ${doc.title}`}
                              onClick={() => setPendingDeleteId(doc.id)}
                              className="p-1.5 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-300 cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            ) : sidebar === 'practice' ? (
              /* Practice View */
              <section className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="text-xl font-bold text-white">Practice Quiz</h1>
                    <p className="text-xs text-slate-400">
                      Test yourself on questions grounded directly in your uploaded materials.
                    </p>
                  </div>
                  {documents.length > 0 && (
                    <select
                      aria-label="Select document to practise"
                      value={practiceDocId ?? ''}
                      onChange={(e) => {
                        const target = documents.find((d) => d.id === e.target.value);
                        if (target) startPracticeForDoc(target);
                      }}
                      className="rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs text-white"
                    >
                      <option value="">Choose a document...</option>
                      {documents.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.title}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {quizQuestions.length === 0 ? (
                  <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-8 text-center text-xs text-slate-400">
                    {documents.length === 0
                      ? 'Upload a document in Library first to generate a practice quiz.'
                      : 'Select a document above or click Practise inside any document workspace.'}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {quizQuestions.map((q, idx) => (
                      <div
                        key={q.id}
                        className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-3"
                      >
                        <div className="text-xs font-semibold text-white">
                          {idx + 1}. {q.prompt}
                        </div>
                        <div className="space-y-2">
                          {q.options.map((opt, optIdx) => {
                            const chosen = selectedAnswers[q.id] === optIdx;
                            const isCorrect = q.correctIndex === optIdx;
                            let styleClass =
                              'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700';
                            if (quizSubmitted) {
                              if (isCorrect) {
                                styleClass = 'bg-emerald-500/15 border-emerald-400 text-emerald-200';
                              } else if (chosen && !isCorrect) {
                                styleClass = 'bg-red-500/15 border-red-400 text-red-200';
                              }
                            } else if (chosen) {
                              styleClass = 'bg-indigo-500/15 border-indigo-400 text-indigo-200';
                            }

                            return (
                              <button
                                key={optIdx}
                                type="button"
                                disabled={quizSubmitted}
                                onClick={() =>
                                  setSelectedAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                                }
                                className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs cursor-pointer ${styleClass}`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {quizSubmitted && (
                          <div className="text-xs text-emerald-300 pt-1">{q.explanation}</div>
                        )}
                      </div>
                    ))}

                    {!quizSubmitted ? (
                      <button
                        type="button"
                        onClick={() => void handleSubmitQuiz()}
                        className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
                      >
                        Check answers
                      </button>
                    ) : (
                      <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200 font-semibold">
                        Score:{' '}
                        {quizQuestions.filter((q) => selectedAnswers[q.id] === q.correctIndex).length}{' '}
                        / {quizQuestions.length} correct
                      </div>
                    )}
                  </div>
                )}
              </section>
            ) : sidebar === 'progress' ? (
              /* Progress View */
              <section className="space-y-5">
                <h1 className="text-xl font-bold text-white">Study Progress</h1>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: 'Documents', value: documents.length },
                    {
                      label: 'Total Pages',
                      value: documents.reduce((sum, d) => sum + d.pageCount, 0)
                    },
                    { label: 'Live Sessions', value: sessions.length },
                    {
                      label: 'Questions Asked',
                      value: sessions.reduce((sum, s) => sum + s.questionsAsked.length, 0)
                    }
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-xl border border-slate-800 bg-slate-900/80 p-4"
                    >
                      <div className="text-xs text-slate-400">{stat.label}</div>
                      <div className="text-2xl font-bold text-white mt-1">{stat.value}</div>
                    </div>
                  ))}
                </div>

                <div className="space-y-3">
                  {documents.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-white truncate">{d.title}</div>
                        <div className="w-full h-2 rounded-full bg-slate-800 mt-2 overflow-hidden">
                          <div
                            className="h-full bg-emerald-400 rounded-full"
                            style={{ width: `${d.progressPercent}%` }}
                          />
                        </div>
                      </div>
                      <span className="text-xs font-mono text-emerald-300 shrink-0">
                        {d.progressPercent}%
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            ) : (
              /* Global Activity View */
              <section className="space-y-4">
                <h1 className="text-xl font-bold text-white">Recent Activity</h1>
                {sessions.length === 0 ? (
                  <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-8 text-center text-xs text-slate-400">
                    No live presenter or study class sessions recorded yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {sessions.map((s) => {
                      const doc = documents.find((d) => d.id === s.documentId);
                      return (
                        <div
                          key={s.sessionId}
                          className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 text-xs space-y-1.5"
                        >
                          <div className="flex justify-between font-semibold text-white">
                            <span>
                              {doc?.title ?? 'Presentation'} ({s.mode})
                            </span>
                            <span className="text-slate-400">{formatRelativeTime(s.startedAt)}</span>
                          </div>
                          <div className="text-slate-400">
                            Duration: {s.durationSec}s · Page {s.currentPage} · {s.questionsAsked.length} questions ·{' '}
                            {s.comprehensionEvents.length} comprehension signals
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {pendingDeleteId && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 max-w-sm w-full space-y-4">
            <h3 className="text-sm font-bold text-white">Remove from shelf?</h3>
            <p className="text-xs text-slate-400">
              This permanently removes this document from your private shelf.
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
                  if (activeDocId === id) setActiveDocId(null);
                  void onDeleteDocument(id);
                }}
                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs text-white font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
