import type { DocumentPage, PresenterConfig } from './schemas.js';

export interface GroundedAnswer {
  answer: string;
  citedPages: number[];
  grounded: boolean;
  provider: 'local-grounded' | 'gemini';
}

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'of', 'to', 'in',
  'for', 'with', 'this', 'that', 'it', 'what', 'how', 'why', 'when', 'where',
  'who', 'can', 'you', 'me', 'about', 'from', 'does', 'do', 'are', 'was', 'be'
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function scorePage(page: DocumentPage, queryTokens: string[], isCurrentPage: boolean): number {
  if (queryTokens.length === 0) return isCurrentPage ? 1 : 0;
  const titleLower = page.title.toLowerCase();
  const notesLower = page.notes.toLowerCase();
  const textLower = page.text.toLowerCase();

  let score = isCurrentPage ? 0.5 : 0;
  for (const tok of queryTokens) {
    if (titleLower.includes(tok)) score += 3;
    if (notesLower.includes(tok)) score += 2;
    if (textLower.includes(tok)) score += 1.5;
  }
  return score;
}

/**
 * Answers a viewer/student question strictly grounded in the uploaded deck/document pages.
 * Optionally uses a user-supplied Gemini API key (BYOK), falling back cleanly offline.
 */
export async function answerGroundedQuestion(
  question: string,
  pages: DocumentPage[],
  currentPageIndex: number,
  config: PresenterConfig,
  options: { geminiApiKey?: string; timeoutMs?: number } = {}
): Promise<GroundedAnswer> {
  const cleanQ = question.trim();
  if (!cleanQ || pages.length === 0) {
    return {
      answer: 'Please ask a question about the current presentation or document.',
      citedPages: [],
      grounded: false,
      provider: 'local-grounded'
    };
  }

  const queryTokens = tokenize(cleanQ);
  const deictic = /\b(this slide|this page|here|current|above|explain|summarize|summary)\b/i.test(cleanQ);

  const ranked = pages
    .map((page, idx) => ({
      page,
      idx,
      score: scorePage(page, queryTokens, idx === currentPageIndex)
    }))
    .sort((a, b) => b.score - a.score);

  const currentPage = pages[currentPageIndex] ?? pages[0]!;
  const topMatches = deictic
    ? [currentPage, ...ranked.filter((r) => r.idx !== currentPageIndex && r.score > 1).slice(0, 2).map((r) => r.page)]
    : ranked.filter((r) => r.score >= 1.5).slice(0, 3).map((r) => r.page);

  if (options.geminiApiKey && typeof fetch === 'function') {
    const contextPages = topMatches.length > 0 ? topMatches : [currentPage];
    const contextBlock = contextPages
      .map(
        (p) =>
          `[Page ${p.pageNumber}: ${p.title}]\n${p.text}\n${p.notes ? `Notes: ${p.notes}` : ''}`
      )
      .join('\n\n');

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller
      ? setTimeout(() => controller.abort(), options.timeoutMs ?? 8000)
      : null;

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(options.geminiApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller?.signal,
          body: JSON.stringify({
            systemInstruction: {
              parts: [
                {
                  text: `You are ${config.presenterName || 'an AI presenter'} speaking in a ${config.tone} tone. Answer strictly from the provided deck/document excerpts below. Always cite the page/slide number(s). If the answer is not present in the excerpts, state clearly that it is not covered in this deck.`
                }
              ]
            },
            contents: [
              {
                role: 'user',
                parts: [{ text: `Context:\n${contextBlock}\n\nQuestion: ${cleanQ}` }]
              }
            ]
          })
        }
      );

      if (response.ok) {
        const json = (await response.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) {
          return {
            answer: text,
            citedPages: contextPages.map((p) => p.pageNumber),
            grounded: true,
            provider: 'gemini'
          };
        }
      }
    } catch {
      // Fall back cleanly to local grounded synthesis
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  if (topMatches.length === 0) {
    return {
      answer: `That specific topic isn't covered in this deck. Right now we're on page ${currentPage.pageNumber} ("${currentPage.title}"), which covers: ${currentPage.bullets[0] ?? (currentPage.text.slice(0, 120) || currentPage.title)}.`,
      citedPages: [currentPage.pageNumber],
      grounded: false,
      provider: 'local-grounded'
    };
  }

  const primary = topMatches[0]!;
  const candidateLines = Array.from(
    new Set([
      ...primary.bullets,
      ...primary.text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean),
      ...(primary.notes ? [primary.notes.trim()] : [])
    ])
  );

  const matchedSentences = candidateLines
    .filter((line) => {
      const lower = line.toLowerCase();
      return queryTokens.some((tok) => lower.includes(tok));
    })
    .slice(0, 3);

  const excerpt =
    matchedSentences.length > 0
      ? matchedSentences.join(' • ')
      : primary.notes.trim() ||
        primary.bullets.slice(0, 3).join(' • ') ||
        primary.text.slice(0, 220);

  const citedPages = Array.from(new Set(topMatches.map((p) => p.pageNumber)));
  const prefix =
    config.tone === 'energetic'
      ? `Great question! `
      : config.tone === 'calm'
      ? `Looking closely at the material, `
      : '';

  return {
    answer: `${prefix}Based on page ${primary.pageNumber} ("${primary.title}"): ${excerpt}`,
    citedPages,
    grounded: true,
    provider: 'local-grounded'
  };
}
