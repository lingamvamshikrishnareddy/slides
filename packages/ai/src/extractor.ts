import type { Deck } from '@deckforge/doc-model';
import type {
  DocumentPage,
  ExtractedQuestion,
  ExtractedTopic,
  PracticeQuestion
} from './schemas.js';

function cleanLine(line: string): string {
  return line.replace(/^[•\-*\d.)]+\s*/, '').trim();
}

/**
 * Converts a Deckforge Deck into canonical DocumentPage[] chunks for narration,
 * topic extraction, and strict grounded Q&A retrieval.
 */
export function deckToDocumentPages(deck: Deck): DocumentPage[] {
  return deck.slideOrder.map((slideId, idx) => {
    const slide = deck.slides[slideId];
    if (!slide) {
      return {
        pageNumber: idx + 1,
        slideId,
        title: `Slide ${idx + 1}`,
        text: '',
        notes: '',
        bullets: []
      };
    }

    const elements = Object.values(slide.elements)
      .filter((el) => !el.hidden)
      .sort((a, b) => a.z.localeCompare(b.z));

    const textBlocks: string[] = [];
    const bullets: string[] = [];
    let inferredTitle = '';

    for (const el of elements) {
      if (el.type === 'text') {
        const lines = el.content
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        if (!inferredTitle && el.fontSize >= 28 && lines[0]) {
          inferredTitle = cleanLine(lines[0]);
        }
        for (const line of lines) {
          textBlocks.push(line);
          if (/^(?:•|-|\*|\d+[.)])\s+/.test(line)) {
            bullets.push(cleanLine(line));
          } else if (line !== inferredTitle && line.length <= 160) {
            bullets.push(line);
          }
        }
      } else if (el.type === 'table') {
        const rowsText = el.data
          .map((row) => row.filter(Boolean).join(' | '))
          .filter(Boolean);
        textBlocks.push(...rowsText);
        if (rowsText.length > 0) {
          bullets.push(...rowsText.slice(0, 4));
        }
      }
    }

    const title = inferredTitle || slide.name || `Slide ${idx + 1}`;
    return {
      pageNumber: idx + 1,
      slideId: slide.id,
      title,
      text: textBlocks.join('\n'),
      notes: slide.notes ?? '',
      bullets: Array.from(new Set(bullets)).slice(0, 8)
    };
  });
}

/**
 * Extracts structured topic clusters from canonical pages.
 */
export function extractTopicsFromPages(pages: DocumentPage[]): ExtractedTopic[] {
  const topics: ExtractedTopic[] = [];
  const seenTitles = new Set<string>();

  for (const page of pages) {
    const lines = page.text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const candidateHeadings = lines.filter((line) => {
      if (line.startsWith('#')) return true;
      const cleaned = cleanLine(line);
      if (cleaned.length < 3 || cleaned.length > 70) return false;
      if (/[.!?]$/.test(cleaned)) return false;
      const words = cleaned.split(/\s+/);
      if (words.length > 8) return false;
      const isAllCaps = cleaned === cleaned.toUpperCase() && /[A-Z]/.test(cleaned);
      const isTitleCase = words.filter((w) => /^[A-Z]/.test(w)).length >= Math.ceil(words.length * 0.6);
      return isAllCaps || isTitleCase;
    });

    const primaryTitle = cleanLine(
      page.title && !/^Slide \d+$|^Page \d+$/i.test(page.title)
        ? page.title
        : candidateHeadings[0] ?? page.title ?? `Section ${page.pageNumber}`
    );

    const keyPoints = (page.bullets.length > 0 ? page.bullets : lines.slice(0, 4))
      .map(cleanLine)
      .filter((p) => p && p !== primaryTitle)
      .slice(0, 4);

    const key = primaryTitle.toLowerCase();
    if (!seenTitles.has(key) && primaryTitle.length > 0) {
      seenTitles.add(key);
      const summary =
        keyPoints[0] ??
        lines.find((l) => cleanLine(l) !== primaryTitle) ??
        `Covers ${primaryTitle} on page ${page.pageNumber}.`;
      topics.push({
        id: `topic-${topics.length + 1}`,
        title: primaryTitle,
        summary: cleanLine(summary),
        pageNumbers: [page.pageNumber],
        keyPoints
      });
    }

    // Add sub-topics for multi-section single-page documents (e.g., resumes, notes)
    for (const h of candidateHeadings) {
      const subTitle = cleanLine(h).replace(/^#+\s*/, '');
      const subKey = subTitle.toLowerCase();
      if (subTitle.length >= 3 && !seenTitles.has(subKey) && topics.length < 12) {
        seenTitles.add(subKey);
        const hIdx = lines.indexOf(h);
        const nextLine = lines[hIdx + 1] ? cleanLine(lines[hIdx + 1]!) : '';
        topics.push({
          id: `topic-${topics.length + 1}`,
          title: subTitle,
          summary: nextLine || `Section covered on page ${page.pageNumber}.`,
          pageNumbers: [page.pageNumber],
          keyPoints: nextLine ? [nextLine] : []
        });
      }
    }
  }

  if (topics.length === 0 && pages.length > 0) {
    topics.push({
      id: 'topic-1',
      title: pages[0]!.title || 'Document Overview',
      summary: pages[0]!.text.slice(0, 140) || 'Uploaded content ready for review.',
      pageNumbers: [1],
      keyPoints: pages[0]!.bullets.slice(0, 3)
    });
  }

  return topics;
}

/**
 * Extracts explicit questions ending with '?' from document text and supplements
 * with grounded review questions for key pages.
 */
export function extractQuestionsFromPages(
  pages: DocumentPage[],
  topics: ExtractedTopic[] = extractTopicsFromPages(pages)
): ExtractedQuestion[] {
  const questions: ExtractedQuestion[] = [];
  const seen = new Set<string>();

  for (const page of pages) {
    const sentences = page.text.split(/(?<=[.!?])\s+|\r?\n/);
    for (let i = 0; i < sentences.length; i++) {
      const s = sentences[i]!.trim();
      if (s.endsWith('?') && s.length >= 10 && s.length <= 220 && !seen.has(s.toLowerCase())) {
        seen.add(s.toLowerCase());
        const next = sentences[i + 1]?.trim();
        const answer =
          next && !next.endsWith('?')
            ? next
            : page.notes?.trim() ||
              `Covered on page ${page.pageNumber}: ${page.bullets[0] ?? page.title}.`;
        questions.push({
          id: `q-${questions.length + 1}`,
          question: s,
          answer,
          pageNumber: page.pageNumber,
          source: 'detected'
        });
      }
    }
  }

  // Generate grounded study/comprehension questions from extracted topics if few explicit questions exist
  for (const topic of topics) {
    if (questions.length >= 6) break;
    const prompt = `What are the key takeaways for "${topic.title}"?`;
    if (seen.has(prompt.toLowerCase())) continue;
    seen.add(prompt.toLowerCase());

    const answer =
      topic.keyPoints.length > 0
        ? topic.keyPoints.join('; ')
        : topic.summary;

    questions.push({
      id: `q-${questions.length + 1}`,
      question: prompt,
      answer,
      pageNumber: topic.pageNumbers[0] ?? 1,
      source: 'generated'
    });
  }

  return questions;
}

/**
 * Builds an interactive multiple-choice Practice Quiz grounded strictly in the document.
 */
export function generatePracticeQuiz(
  pages: DocumentPage[],
  topics: ExtractedTopic[] = extractTopicsFromPages(pages)
): PracticeQuestion[] {
  const quiz: PracticeQuestion[] = [];
  const allSummaries = topics
    .map((t) => t.keyPoints[0] || t.summary)
    .filter((s) => s.length >= 8);

  for (let i = 0; i < topics.length && quiz.length < 6; i++) {
    const topic = topics[i]!;
    const correctAnswer = (topic.keyPoints[0] || topic.summary).slice(0, 140);
    if (!correctAnswer) continue;

    const distractors = allSummaries
      .filter((s) => s !== correctAnswer)
      .slice(0, 3)
      .map((s) => s.slice(0, 140));

    const fallbackDistractors = [
      'Not mentioned in this presentation or document.',
      'Deferred to an unscheduled external appendix.',
      'Applies only to unrelated third-party templates.'
    ];

    while (distractors.length < 3) {
      distractors.push(fallbackDistractors[distractors.length]!);
    }

    const insertPos = i % 4;
    const options = [...distractors.slice(0, 3)];
    options.splice(insertPos, 0, correctAnswer);

    quiz.push({
      id: `pq-${quiz.length + 1}`,
      prompt: `According to page ${topic.pageNumbers[0] ?? 1}, what best describes "${topic.title}"?`,
      options,
      correctIndex: insertPos,
      explanation: `Grounded on page ${topic.pageNumbers[0] ?? 1} ("${topic.title}"): ${correctAnswer}`,
      pageNumber: topic.pageNumbers[0] ?? 1
    });
  }

  return quiz;
}
