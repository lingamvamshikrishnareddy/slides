import { describe, it, expect } from 'vitest';
import { createInitialDeck } from '@deckforge/doc-model';
import {
  VOICE_PERSONAS,
  answerGroundedQuestion,
  buildSlideNarration,
  createDefaultPresenterConfig,
  deckToDocumentPages,
  extractQuestionsFromPages,
  extractTopicsFromPages,
  generatePracticeQuiz
} from '../index.js';

describe('@deckforge/ai', () => {
  it('exposes all 8 distinct voice personas and builds persona-configured narration', () => {
    expect(VOICE_PERSONAS).toHaveLength(8);
    const deck = createInitialDeck('Q4 Revenue Review');
    const slideId = deck.slideOrder[0]!;
    deck.slides[slideId]!.notes = 'Annual recurring revenue grew 42% year over year.';

    const pages = deckToDocumentPages(deck);
    const config = {
      ...createDefaultPresenterConfig(deck.id),
      presenterName: 'Riya',
      voiceId: 'kore' as const,
      tone: 'professional' as const,
      style: 'conversation' as const,
      pace: 'calm' as const
    };

    const script = buildSlideNarration(pages[0]!, config, 0, 2);
    expect(script.fullText).toContain("I'm Riya.");
    expect(script.fullText).toContain('42% year over year');
    expect(script.checkInPrompt).toBeTruthy();

    const exampleScript = buildSlideNarration(pages[0]!, config, 0, 2, 'example_please');
    expect(exampleScript.fullText).toContain('42%');
  });

  it('extracts topics, questions, practice quizzes, and answers strictly grounded questions', async () => {
    const pages = [
      {
        pageNumber: 1,
        title: 'Sovereign AI Architecture',
        text: 'Sovereign AI Architecture\n• 60 Languages supported natively\n• Latency under 180ms\nHow does voice barge-in work?\nVoice barge-in cancels TTS immediately on user speech.',
        notes: '',
        bullets: ['60 Languages supported natively', 'Latency under 180ms']
      },
      {
        pageNumber: 2,
        title: 'Seed Round Metrics',
        text: 'Seed Round Metrics\n• Seed Round target is $5M\n• 12 enterprise pilots active',
        notes: '',
        bullets: ['Seed Round target is $5M', '12 enterprise pilots active']
      }
    ];

    const topics = extractTopicsFromPages(pages);
    expect(topics.length).toBeGreaterThanOrEqual(2);
    expect(topics[0]!.title).toBe('Sovereign AI Architecture');

    const questions = extractQuestionsFromPages(pages, topics);
    expect(questions.some((q) => q.question.includes('How does voice barge-in work?'))).toBe(true);

    const quiz = generatePracticeQuiz(pages, topics);
    expect(quiz.length).toBeGreaterThan(0);
    expect(quiz[0]!.options.length).toBe(4);

    const config = createDefaultPresenterConfig('deck-1');
    const inDeck = await answerGroundedQuestion('What is the seed round target?', pages, 0, config);
    expect(inDeck.grounded).toBe(true);
    expect(inDeck.citedPages).toContain(2);
    expect(inDeck.answer).toContain('$5M');

    const offDeck = await answerGroundedQuestion('What is the weather in Tokyo?', pages, 0, config);
    expect(offDeck.grounded).toBe(false);
    expect(offDeck.answer).toContain("isn't covered");
  });
});
