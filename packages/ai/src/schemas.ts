import { z } from 'zod';
import { DeckSchema } from '@deckforge/doc-model';

export const VoicePersonaIdSchema = z.enum([
  'aoede',
  'kore',
  'leda',
  'charon',
  'orus',
  'puck',
  'fenrir',
  'zephyr'
]);

export type VoicePersonaId = z.infer<typeof VoicePersonaIdSchema>;

export interface VoicePersona {
  id: VoicePersonaId;
  name: string;
  description: string;
  recommendedUseCase: string;
  pitch: number;
  baseRate: number;
  preferredGender: 'female' | 'male';
}

export const VOICE_PERSONAS: VoicePersona[] = [
  {
    id: 'aoede',
    name: 'Aoede',
    description: 'Bright and friendly',
    recommendedUseCase: 'Default; product demos, onboarding, general pitches',
    pitch: 1.08,
    baseRate: 1.0,
    preferredGender: 'female'
  },
  {
    id: 'kore',
    name: 'Kore',
    description: 'Warm, neutral, professional',
    recommendedUseCase: 'Enterprise sales, B2B proposals, client briefings',
    pitch: 1.0,
    baseRate: 0.98,
    preferredGender: 'female'
  },
  {
    id: 'leda',
    name: 'Leda',
    description: 'Soft, patient',
    recommendedUseCase: 'Educational walkthroughs, complex technical explainers',
    pitch: 1.05,
    baseRate: 0.93,
    preferredGender: 'female'
  },
  {
    id: 'charon',
    name: 'Charon',
    description: 'Deep, calm, reassuring',
    recommendedUseCase: 'Executive updates, financial or security briefings',
    pitch: 0.85,
    baseRate: 0.94,
    preferredGender: 'male'
  },
  {
    id: 'orus',
    name: 'Orus',
    description: 'Measured and clear',
    recommendedUseCase: 'Structured legal, compliance, or architecture reviews',
    pitch: 0.92,
    baseRate: 0.96,
    preferredGender: 'male'
  },
  {
    id: 'puck',
    name: 'Puck',
    description: 'Upbeat, energetic',
    recommendedUseCase: 'Startup pitches, marketing launches, creative decks',
    pitch: 1.12,
    baseRate: 1.06,
    preferredGender: 'male'
  },
  {
    id: 'fenrir',
    name: 'Fenrir',
    description: 'Firm and direct',
    recommendedUseCase: 'Board updates, concise operational reviews',
    pitch: 0.88,
    baseRate: 1.02,
    preferredGender: 'male'
  },
  {
    id: 'zephyr',
    name: 'Zephyr',
    description: 'Light and quick',
    recommendedUseCase: 'Short recaps, rapid feature overviews',
    pitch: 1.1,
    baseRate: 1.08,
    preferredGender: 'female'
  }
];

export const PresenterToneSchema = z.enum(['friendly', 'professional', 'energetic', 'calm']);
export type PresenterTone = z.infer<typeof PresenterToneSchema>;

export const PresenterStyleSchema = z.enum(['conversation', 'keynote']);
export type PresenterStyle = z.infer<typeof PresenterStyleSchema>;

export const PresenterPaceSchema = z.enum(['calm', 'normal']);
export type PresenterPace = z.infer<typeof PresenterPaceSchema>;

export const PresenterConfigSchema = z.object({
  deckId: z.string(),
  presenterName: z.string().default(''),
  voiceId: VoicePersonaIdSchema.default('aoede'),
  tone: PresenterToneSchema.default('friendly'),
  style: PresenterStyleSchema.default('conversation'),
  pace: PresenterPaceSchema.default('normal')
});

export type PresenterConfig = z.infer<typeof PresenterConfigSchema>;

export function createDefaultPresenterConfig(deckId: string): PresenterConfig {
  return {
    deckId,
    presenterName: '',
    voiceId: 'aoede',
    tone: 'friendly',
    style: 'conversation',
    pace: 'normal'
  };
}

export const DocumentSourceTypeSchema = z.enum([
  'pptx',
  'pdf',
  'docx',
  'md',
  'txt',
  'image',
  'paste',
  'deck'
]);

export type DocumentSourceType = z.infer<typeof DocumentSourceTypeSchema>;

export const DocumentPageSchema = z.object({
  pageNumber: z.number().int().positive(),
  slideId: z.string().optional(),
  title: z.string().default(''),
  text: z.string().default(''),
  notes: z.string().default(''),
  bullets: z.array(z.string()).default([]),
  imageDataUrl: z.string().optional()
});

export type DocumentPage = z.infer<typeof DocumentPageSchema>;

export const ExtractedTopicSchema = z.object({
  id: z.string(),
  title: z.string(),
  summary: z.string(),
  pageNumbers: z.array(z.number().int().positive()),
  keyPoints: z.array(z.string())
});

export type ExtractedTopic = z.infer<typeof ExtractedTopicSchema>;

export const ExtractedQuestionSchema = z.object({
  id: z.string(),
  question: z.string(),
  answer: z.string(),
  pageNumber: z.number().int().positive(),
  source: z.enum(['detected', 'generated'])
});

export type ExtractedQuestion = z.infer<typeof ExtractedQuestionSchema>;

export const PracticeQuestionSchema = z.object({
  id: z.string(),
  prompt: z.string(),
  options: z.array(z.string()).min(2),
  correctIndex: z.number().int().nonnegative(),
  explanation: z.string(),
  pageNumber: z.number().int().positive()
});

export type PracticeQuestion = z.infer<typeof PracticeQuestionSchema>;

export const ComprehensionEventTypeSchema = z.enum([
  'understood',
  'explain_again',
  'example_please',
  'question'
]);

export type ComprehensionEventType = z.infer<typeof ComprehensionEventTypeSchema>;

export const TranscriptEntrySchema = z.object({
  id: z.string(),
  speaker: z.enum(['ai', 'user']),
  text: z.string(),
  pageNumber: z.number().int().positive(),
  timestamp: z.string()
});

export type TranscriptEntry = z.infer<typeof TranscriptEntrySchema>;

export const ComprehensionEventSchema = z.object({
  id: z.string(),
  type: ComprehensionEventTypeSchema,
  pageNumber: z.number().int().positive(),
  timestamp: z.string(),
  note: z.string().optional()
});

export type ComprehensionEvent = z.infer<typeof ComprehensionEventSchema>;

export const LiveSessionSchema = z.object({
  sessionId: z.string(),
  documentId: z.string(),
  viewerName: z.string().default('Viewer'),
  mode: z.enum(['presenter', 'class']),
  startedAt: z.string(),
  endedAt: z.string().optional(),
  currentPage: z.number().int().positive(),
  durationSec: z.number().nonnegative().default(0),
  transcript: z.array(TranscriptEntrySchema).default([]),
  questionsAsked: z.array(z.string()).default([]),
  comprehensionEvents: z.array(ComprehensionEventSchema).default([])
});

export type LiveSession = z.infer<typeof LiveSessionSchema>;

export const LibraryDocumentSchema = z.object({
  id: z.string(),
  title: z.string(),
  fileName: z.string().optional(),
  sourceType: DocumentSourceTypeSchema,
  fileSize: z.number().nonnegative().default(0),
  pageCount: z.number().int().positive(),
  status: z.enum(['processing', 'ready', 'error']).default('ready'),
  errorMessage: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  shareToken: z.string(),
  deck: DeckSchema.optional(),
  pages: z.array(DocumentPageSchema).min(1),
  topics: z.array(ExtractedTopicSchema).default([]),
  questions: z.array(ExtractedQuestionSchema).default([]),
  presenterConfig: PresenterConfigSchema,
  progressPercent: z.number().min(0).max(100).default(0),
  lastStudiedAt: z.string().optional()
});

export type LibraryDocument = z.infer<typeof LibraryDocumentSchema>;
