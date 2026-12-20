import { VOICE_PERSONAS, type PresenterPace, type VoicePersonaId } from '@deckforge/ai';

export interface SpeechControllerOptions {
  voiceId: VoicePersonaId;
  pace: PresenterPace;
  muted: boolean;
  onSegmentChange: (segmentIndex: number, segmentText: string) => void;
  onComplete: () => void;
}

/**
 * Coordinates synchronized live captions and Web Speech API TTS playback
 * with instant barge-in cancellation and muted/headless timer fallback.
 */
export class SynchronizedSpeechPlayer {
  private cancelled = false;
  private paused = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private currentIndex = 0;
  private segments: string[] = [];
  private options: SpeechControllerOptions | null = null;

  play(segments: string[], options: SpeechControllerOptions): void {
    this.stop();
    this.cancelled = false;
    this.paused = false;
    this.segments = segments.length > 0 ? segments : [''];
    this.currentIndex = 0;
    this.options = options;
    this.speakNext();
  }

  pause(): void {
    this.paused = true;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore in headless environments
      }
    }
  }

  resume(): void {
    if (!this.paused || this.cancelled || !this.options) return;
    this.paused = false;
    this.speakNext();
  }

  updateMuted(muted: boolean): void {
    if (!this.options) return;
    this.options.muted = muted;
    if (muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  stop(): void {
    this.cancelled = true;
    this.paused = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  private speakNext(): void {
    if (this.cancelled || this.paused || !this.options) return;
    if (this.currentIndex >= this.segments.length) {
      this.options.onComplete();
      return;
    }

    const segment = this.segments[this.currentIndex]!;
    this.options.onSegmentChange(this.currentIndex, segment);

    const persona = VOICE_PERSONAS.find((v) => v.id === this.options?.voiceId) ?? VOICE_PERSONAS[0]!;
    const paceFactor = this.options.pace === 'calm' ? 0.88 : 1.0;
    const rate = Math.max(0.7, Math.min(1.4, persona.baseRate * paceFactor));
    const wordCount = Math.max(3, segment.split(/\s+/).length);
    const fallbackDurationMs = Math.max(1600, Math.round((wordCount / (2.5 * rate)) * 1000));
    const pauseBetweenMs = this.options.pace === 'calm' ? 450 : 200;

    const advance = () => {
      if (this.cancelled || this.paused) return;
      this.currentIndex += 1;
      this.timer = setTimeout(() => this.speakNext(), pauseBetweenMs);
    };

    const hasSpeech =
      !this.options.muted &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined';

    if (hasSpeech) {
      try {
        const utter = new SpeechSynthesisUtterance(segment);
        utter.pitch = persona.pitch;
        utter.rate = rate;

        const voices = window.speechSynthesis.getVoices();
        if (voices.length > 0) {
          const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
          const pool = englishVoices.length > 0 ? englishVoices : voices;
          const idx = VOICE_PERSONAS.findIndex((v) => v.id === persona.id);
          utter.voice = pool[Math.max(0, idx) % pool.length] ?? null;
        }

        let settled = false;
        const safetyTimer = setTimeout(() => {
          if (!settled) {
            settled = true;
            advance();
          }
        }, fallbackDurationMs + 3500);

        utter.onend = () => {
          if (!settled) {
            settled = true;
            clearTimeout(safetyTimer);
            advance();
          }
        };
        utter.onerror = () => {
          if (!settled) {
            settled = true;
            clearTimeout(safetyTimer);
            advance();
          }
        };

        window.speechSynthesis.speak(utter);
        return;
      } catch {
        // Fallback to timer-driven caption progression
      }
    }

    this.timer = setTimeout(advance, fallbackDurationMs);
  }
}
