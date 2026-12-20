import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  VOICE_PERSONAS,
  answerGroundedQuestion,
  buildSlideNarration,
  type ComprehensionEvent,
  type ComprehensionEventType,
  type LibraryDocument,
  type LiveSession,
  type TranscriptEntry
} from '@deckforge/ai';
import {
  ChevronLeft,
  ChevronRight,
  Hand,
  Mic,
  MicOff,
  Pause,
  Play,
  MessageSquare,
  Send,
  X,
  Volume2,
  VolumeX,
  Sparkles,
  CheckCircle2,
  RotateCcw,
  Lightbulb
} from 'lucide-react';
import { PageStagePreview } from './PageStagePreview.js';
import { SynchronizedSpeechPlayer } from './speechEngine.js';

export interface LiveVoiceRoomProps {
  document: LibraryDocument;
  mode: 'presenter' | 'class';
  initialPageIndex?: number;
  viewerName?: string;
  geminiApiKey?: string;
  onSessionSaved?: (session: LiveSession) => void;
  onExit: () => void;
}

type CaptionSize = 'S' | 'M' | 'L';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const LiveVoiceRoom: React.FC<LiveVoiceRoomProps> = ({
  document,
  mode,
  initialPageIndex = 0,
  viewerName = 'Viewer',
  geminiApiKey,
  onSessionSaved,
  onExit
}) => {
  const pages = document.pages;
  const totalPages = pages.length;
  const config = document.presenterConfig;
  const persona = useMemo(
    () => VOICE_PERSONAS.find((v) => v.id === config.voiceId) ?? VOICE_PERSONAS[0]!,
    [config.voiceId]
  );
  const presenterLabel = config.presenterName.trim() || persona.name;

  const [currentIndex, setCurrentIndex] = useState(() =>
    Math.max(0, Math.min(initialPageIndex, totalPages - 1))
  );
  const [stageWidth, setStageWidth] = useState(660);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [captionSize, setCaptionSize] = useState<CaptionSize>('M');
  const [activeCaption, setActiveCaption] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [waitingForCheckIn, setWaitingForCheckIn] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [showTextInput, setShowTextInput] = useState(false);
  const [questionDraft, setQuestionDraft] = useState('');
  const [isAnswering, setIsAnswering] = useState(false);

  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [questionsAsked, setQuestionsAsked] = useState<string[]>([]);
  const [comprehensionEvents, setComprehensionEvents] = useState<ComprehensionEvent[]>([]);

  const sessionIdRef = useRef(`sess-${Math.random().toString(36).substring(2, 10)}`);
  const startedAtRef = useRef(new Date().toISOString());
  const startMsRef = useRef(Date.now());
  const playerRef = useRef(new SynchronizedSpeechPlayer());
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const questionInputRef = useRef<HTMLInputElement | null>(null);

  const sessionSnapshotRef = useRef({
    currentIndex,
    transcript,
    questionsAsked,
    comprehensionEvents
  });
  sessionSnapshotRef.current = {
    currentIndex,
    transcript,
    questionsAsked,
    comprehensionEvents
  };

  // Responsive center stage sizing
  useEffect(() => {
    const updateSize = () => {
      const availW = Math.max(320, window.innerWidth - 410);
      const availH = Math.max(240, window.innerHeight - 250);
      const maxByHeight = Math.round((availH * 16) / 9);
      setStageWidth(Math.min(820, availW, maxByHeight));
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const appendTranscript = useCallback(
    (speaker: 'ai' | 'user', text: string, pageNum: number) => {
      setTranscript((prev) => [
        ...prev,
        {
          id: `tr-${Math.random().toString(36).substring(2, 9)}`,
          speaker,
          text,
          pageNumber: pageNum,
          timestamp: new Date().toISOString()
        }
      ]);
    },
    []
  );

  const speakPage = useCallback(
    (index: number, steering?: Exclude<ComprehensionEventType, 'question'>) => {
      const page = pages[index];
      if (!page) return;

      const script = buildSlideNarration(page, config, index, totalPages, steering);
      setWaitingForCheckIn(false);
      setIsPaused(false);
      setIsSpeaking(true);
      setActiveCaption(script.segments[0] ?? script.fullText);
      appendTranscript('ai', script.fullText, page.pageNumber);

      playerRef.current.play(script.segments, {
        voiceId: config.voiceId,
        pace: config.pace,
        muted: isMuted,
        onSegmentChange: (_segIdx, segText) => {
          setActiveCaption(segText);
        },
        onComplete: () => {
          setIsSpeaking(false);
          if (config.style === 'keynote' && index < totalPages - 1) {
            setCurrentIndex((prev) => Math.min(prev + 1, totalPages - 1));
          } else if (config.style === 'conversation' && index < totalPages - 1) {
            setWaitingForCheckIn(true);
          }
        }
      });
    },
    [pages, config, totalPages, isMuted, appendTranscript]
  );

  // Narrate whenever currentIndex changes
  useEffect(() => {
    speakPage(currentIndex);
    return () => {
      playerRef.current.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex]);

  // Save session on exit or unmount
  const flushSession = useCallback(() => {
    playerRef.current.stop();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
    }
    const snap = sessionSnapshotRef.current;
    if (onSessionSaved) {
      onSessionSaved({
        sessionId: sessionIdRef.current,
        documentId: document.id,
        viewerName,
        mode,
        startedAt: startedAtRef.current,
        endedAt: new Date().toISOString(),
        currentPage: snap.currentIndex + 1,
        durationSec: Math.max(1, Math.round((Date.now() - startMsRef.current) / 1000)),
        transcript: snap.transcript,
        questionsAsked: snap.questionsAsked,
        comprehensionEvents: snap.comprehensionEvents
      });
    }
  }, [document.id, mode, viewerName, onSessionSaved]);

  const handleEndSession = useCallback(() => {
    flushSession();
    onExit();
  }, [flushSession, onExit]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') {
        if (e.key === 'Escape') {
          setShowTextInput(false);
        }
        return;
      }
      if (e.key === 'Escape') {
        handleEndSession();
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        setCurrentIndex((i) => Math.min(i + 1, totalPages - 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setCurrentIndex((i) => Math.max(i - 1, 0));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleEndSession, totalPages]);

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    playerRef.current.updateMuted(next);
  };

  const handleTogglePause = () => {
    if (isPaused) {
      setIsPaused(false);
      setIsSpeaking(true);
      playerRef.current.resume();
    } else {
      setIsPaused(true);
      setIsSpeaking(false);
      playerRef.current.pause();
    }
  };

  const logComprehension = (type: ComprehensionEventType, note?: string) => {
    setComprehensionEvents((prev) => [
      ...prev,
      {
        id: `ce-${Math.random().toString(36).substring(2, 9)}`,
        type,
        pageNumber: currentIndex + 1,
        timestamp: new Date().toISOString(),
        note
      }
    ]);
  };

  const handleComprehensionChip = (chip: 'understood' | 'explain_again' | 'example_please') => {
    playerRef.current.stop();
    logComprehension(chip);
    if (chip === 'understood') {
      if (currentIndex < totalPages - 1) {
        setCurrentIndex((i) => Math.min(i + 1, totalPages - 1));
      } else {
        setActiveCaption('Glad that clicked! Let me know if you have any final questions.');
        setIsSpeaking(false);
      }
      return;
    }
    speakPage(currentIndex, chip);
  };

  const handleAskQuestionSubmit = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q) return;

    playerRef.current.stop();
    setWaitingForCheckIn(false);
    setIsPaused(false);
    setQuestionDraft('');
    setIsAnswering(true);

    const pageNum = currentIndex + 1;
    appendTranscript('user', q, pageNum);
    setQuestionsAsked((prev) => [...prev, q]);
    logComprehension('question', q);
    setActiveCaption(`Thinking about: "${q}"...`);

    const result = await answerGroundedQuestion(q, pages, currentIndex, config, {
      geminiApiKey
    });

    setIsAnswering(false);
    appendTranscript('ai', result.answer, result.citedPages[0] ?? pageNum);
    setActiveCaption(result.answer);
    setIsSpeaking(true);

    const answerSegments = result.answer
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    playerRef.current.play(answerSegments.length > 0 ? answerSegments : [result.answer], {
      voiceId: config.voiceId,
      pace: config.pace,
      muted: isMuted,
      onSegmentChange: (_idx, seg) => setActiveCaption(seg),
      onComplete: () => {
        setIsSpeaking(false);
        setWaitingForCheckIn(true);
      }
    });
  };

  const handleBargeInVoice = () => {
    // Immediate TTS barge-in
    playerRef.current.stop();
    setIsSpeaking(false);
    setIsPaused(true);

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRecCtor = win.SpeechRecognition ?? win.webkitSpeechRecognition;

    if (!SpeechRecCtor) {
      setShowTextInput(true);
      setActiveCaption('Microphone speech recognition is unavailable in this browser—type your question below.');
      setTimeout(() => questionInputRef.current?.focus(), 50);
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    try {
      const rec = new SpeechRecCtor();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const spoken = ev.results?.[0]?.[0]?.transcript?.trim() ?? '';
        setIsListening(false);
        if (spoken) {
          void handleAskQuestionSubmit(spoken);
        }
      };
      rec.onerror = () => {
        setIsListening(false);
        setShowTextInput(true);
        setTimeout(() => questionInputRef.current?.focus(), 50);
      };
      rec.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = rec;
      setIsListening(true);
      setActiveCaption(`Listening... ask ${presenterLabel} anything about this deck.`);
      rec.start();
    } catch {
      setIsListening(false);
      setShowTextInput(true);
    }
  };

  const currentPage = pages[currentIndex] ?? pages[0]!;
  const captionClass =
    captionSize === 'S' ? 'text-xs' : captionSize === 'L' ? 'text-lg' : 'text-sm';

  return (
    <div
      role="dialog"
      aria-label="Live AI Presenter Session"
      className="fixed inset-0 z-[9999] bg-slate-950 text-slate-100 flex flex-col select-none overflow-hidden"
    >
      {/* Top Session Bar */}
      <header className="h-12 px-5 border-b border-slate-800/90 bg-slate-900/90 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <h2 className="text-sm font-semibold text-white truncate">{document.title}</h2>
          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300 font-mono shrink-0">
            {currentIndex + 1}/{totalPages} · {mode === 'presenter' ? 'Slide' : 'Page'} {currentIndex + 1}
          </span>
        </div>

        <button
          type="button"
          onClick={handleEndSession}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <X size={14} />
          <span>Exit full screen</span>
        </button>
      </header>

      {/* Main Content: Stage + Companion Panel */}
      <div className="flex-1 flex overflow-hidden">
        {/* Center Stage + Captions */}
        <div className="flex-1 flex flex-col items-center justify-center p-6 overflow-hidden bg-slate-950">
          <div className="relative flex flex-col items-center gap-4">
            <PageStagePreview
              document={document}
              page={currentPage}
              width={stageWidth}
              mode="present"
              className="ring-1 ring-white/10"
            />

            {captionsOn && (
              <div
                aria-live="polite"
                className={`max-w-3xl w-full bg-slate-900/95 border border-slate-700/80 rounded-xl px-5 py-3 text-center text-slate-100 shadow-2xl ${captionClass}`}
              >
                {activeCaption || currentPage.title}
              </div>
            )}
          </div>
        </div>

        {/* Right-Hand Companion Panel */}
        <aside
          aria-label="Presenter companion panel"
          className="w-80 lg:w-96 border-l border-slate-800 bg-slate-900/75 flex flex-col overflow-hidden shrink-0"
        >
          {/* Presenter Identity & Waveform */}
          <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                {presenterLabel.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">
                  {presenterLabel}{' '}
                  <span className="text-xs font-normal text-emerald-400">
                    {isListening
                      ? 'is listening'
                      : isAnswering
                      ? 'is thinking'
                      : isPaused
                      ? 'paused'
                      : isSpeaking
                      ? 'is speaking'
                      : waitingForCheckIn
                      ? 'waiting for you'
                      : 'ready'}
                  </span>
                </div>
                <div className="text-xs text-slate-400">
                  {mode === 'presenter' ? 'Slide' : 'Page'} {currentIndex + 1} of {totalPages} ·{' '}
                  {persona.name} ({config.tone})
                </div>
              </div>
            </div>

            {/* Animated Live Audio Waveform */}
            <div aria-hidden="true" className="flex items-end gap-0.5 h-6 px-1">
              {[0.4, 0.9, 0.6, 1, 0.5].map((h, i) => (
                <span
                  key={i}
                  className={`w-1 rounded-full bg-emerald-400 transition-all duration-300 ${
                    isSpeaking && !isMuted ? 'animate-pulse' : 'opacity-30'
                  }`}
                  style={{
                    height: isSpeaking && !isMuted ? `${Math.round(h * 22)}px` : '4px'
                  }}
                />
              ))}
            </div>
          </div>

          {/* One-Tap Comprehension Chips */}
          <div className="p-4 border-b border-slate-800 space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Quick Responses
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleComprehensionChip('understood')}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <CheckCircle2 size={13} /> I understood
              </button>
              <button
                type="button"
                onClick={() => handleComprehensionChip('explain_again')}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <RotateCcw size={13} /> Explain again
              </button>
              <button
                type="button"
                onClick={() => handleComprehensionChip('example_please')}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <Lightbulb size={13} /> Example please
              </button>
            </div>

            {/* Captions Toggle & S/M/L Size */}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setCaptionsOn((v) => !v)}
                className={`text-xs px-2.5 py-1 rounded border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                  captionsOn
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                Captions {captionsOn ? 'on' : 'off'}
              </button>

              <div className="flex items-center gap-1" role="group" aria-label="Caption size">
                {(['S', 'M', 'L'] as CaptionSize[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setCaptionSize(sz)}
                    className={`w-7 h-7 rounded text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                      captionSize === sz
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Grounded Transcript & Q&A Feed */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span>Live Grounded Transcript</span>
              <span className="flex items-center gap-1 text-emerald-400">
                <Sparkles size={11} /> Deck-only
              </span>
            </div>

            {transcript.map((entry) => (
              <div
                key={entry.id}
                className={`rounded-lg p-2.5 text-xs leading-relaxed ${
                  entry.speaker === 'user'
                    ? 'bg-indigo-500/20 border border-indigo-400/30 text-indigo-100 ml-4'
                    : 'bg-slate-800/80 border border-slate-700/70 text-slate-200 mr-2'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                  <span className="font-semibold">
                    {entry.speaker === 'user' ? viewerName : presenterLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentIndex(entry.pageNumber - 1)}
                    className="hover:text-emerald-400 underline cursor-pointer"
                  >
                    Page {entry.pageNumber}
                  </button>
                </div>
                <p>{entry.text}</p>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {/* Inline Text Question Drawer */}
      {showTextInput && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleAskQuestionSubmit(questionDraft);
          }}
          className="px-6 py-2.5 bg-slate-900 border-t border-slate-800 flex items-center gap-2 shrink-0"
        >
          <input
            ref={questionInputRef}
            type="text"
            aria-label="Ask a question about this presentation"
            placeholder={`Ask ${presenterLabel} a question grounded in this ${mode === 'presenter' ? 'deck' : 'document'}...`}
            value={questionDraft}
            onChange={(e) => setQuestionDraft(e.target.value)}
            className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3.5 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-400"
          />
          <button
            type="submit"
            disabled={!questionDraft.trim() || isAnswering}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs cursor-pointer"
          >
            <Send size={13} /> Ask
          </button>
        </form>
      )}

      {/* Bottom Interactive Control Dock */}
      <footer className="h-16 px-6 border-t border-slate-800 bg-slate-900/95 flex items-center justify-between shrink-0">
        {/* Left: Prev / Next */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous slide"
            disabled={currentIndex === 0}
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 border border-slate-700 text-slate-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            aria-label="Next slide"
            disabled={currentIndex >= totalPages - 1}
            onClick={() => setCurrentIndex((i) => Math.min(totalPages - 1, i + 1))}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 border border-slate-700 text-slate-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        {/* Center: Prominent Voice Barge-In */}
        <button
          type="button"
          onClick={handleBargeInVoice}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-full font-semibold text-xs shadow-lg transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
            isListening
              ? 'bg-amber-400 text-slate-950 animate-pulse'
              : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
          }`}
        >
          {isListening ? <Mic size={15} /> : <Hand size={15} />}
          <span>{isListening ? 'Listening... (tap to stop)' : `Ask ${presenterLabel}`}</span>
        </button>

        {/* Right: Mute, Pause, Type a question, End */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleMute}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            <span>{isMuted ? 'Unmute' : 'Mute'}</span>
          </button>

          <button
            type="button"
            onClick={handleTogglePause}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            {isPaused ? <Play size={14} /> : <Pause size={14} />}
            <span>{isPaused ? 'Resume' : 'Pause'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowTextInput((v) => !v);
              setTimeout(() => questionInputRef.current?.focus(), 50);
            }}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
              showTextInput
                ? 'bg-indigo-500/20 border-indigo-400 text-indigo-200'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
            }`}
          >
            <MessageSquare size={14} />
            <span>Type a question</span>
          </button>

          <button
            type="button"
            onClick={handleEndSession}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
          >
            {isMuted ? <MicOff size={14} className="hidden" /> : null}
            <span>{mode === 'presenter' ? 'End presentation' : 'End class'}</span>
          </button>
        </div>
      </footer>
    </div>
  );
};
