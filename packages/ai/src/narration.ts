import type { ComprehensionEventType, DocumentPage, PresenterConfig } from './schemas.js';

export interface NarrationScript {
  fullText: string;
  segments: string[];
  checkInPrompt?: string;
}

function tonePrefix(tone: PresenterConfig['tone'], pageIndex: number): string {
  if (pageIndex === 0) {
    switch (tone) {
      case 'friendly':
        return "Let's walk through this together.";
      case 'professional':
        return "Let's review the key points cleanly.";
      case 'energetic':
        return "Here's the big picture to kick us off!";
      case 'calm':
        return 'Take a moment as we begin with the core overview.';
    }
  }
  switch (tone) {
    case 'friendly':
      return `Moving on to slide ${pageIndex + 1}.`;
    case 'professional':
      return `Turning to section ${pageIndex + 1}.`;
    case 'energetic':
      return `Next up on slide ${pageIndex + 1}!`;
    case 'calm':
      return `Continuing gently to slide ${pageIndex + 1}.`;
  }
}

function splitIntoCaptionSegments(text: string): string[] {
  const raw = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return raw.length > 0 ? raw : [text];
}

/**
 * Generates a grounded slide/page narration script configured by presenter persona,
 * tone, delivery style, pace, and optional viewer comprehension steering.
 */
export function buildSlideNarration(
  page: DocumentPage,
  config: PresenterConfig,
  pageIndex: number,
  totalPages: number,
  steering?: Exclude<ComprehensionEventType, 'question'>
): NarrationScript {
  const parts: string[] = [];
  const title = page.title.trim() || `Slide ${pageIndex + 1}`;
  const notes = page.notes.trim();
  const bullets = page.bullets.filter((b) => b.trim().length > 0 && b.trim() !== title);

  if (steering === 'explain_again') {
    parts.push(`Sure, let me break down "${title}" step by step.`);
    if (bullets.length > 0) {
      bullets.slice(0, 3).forEach((b, idx) => {
        parts.push(`Point ${idx + 1}: ${b}.`);
      });
    } else if (page.text.trim()) {
      parts.push(page.text.trim().split(/\r?\n/).slice(0, 3).join('. ') + '.');
    } else if (notes) {
      parts.push(notes);
    } else {
      parts.push(`This page focuses on ${title}.`);
    }
  } else if (steering === 'example_please') {
    const noteLines = notes ? notes.split(/(?<=[.!?])\s+|\r?\n/).filter(Boolean) : [];
    const concrete =
      [...bullets, ...noteLines].find((b) => /\d|%|example|case|metric|\$/i.test(b)) ??
      bullets[0] ??
      page.text.split(/\r?\n/).find((l) => l.trim().length > 10 && l.trim() !== title);
    if (concrete) {
      parts.push(`Looking directly at this page, a concrete detail is: ${concrete.trim()}.`);
    } else if (notes) {
      parts.push(`From the presenter notes on "${title}": ${notes}.`);
    } else {
      parts.push(`On "${title}", the slide itself highlights ${title} without extra numerical examples.`);
    }
  } else {
    if (pageIndex === 0 && config.presenterName.trim()) {
      parts.push(`Hello! I'm ${config.presenterName.trim()}.`);
    }
    parts.push(tonePrefix(config.tone, pageIndex));
    parts.push(`This is "${title}" (${pageIndex + 1} of ${totalPages}).`);

    if (notes) {
      parts.push(notes);
    } else if (bullets.length > 0) {
      parts.push(bullets.slice(0, 4).join('. ') + '.');
    } else {
      const bodyLines = page.text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0 && l !== title)
        .slice(0, 4);
      if (bodyLines.length > 0) {
        parts.push(bodyLines.join('. ') + '.');
      }
    }
  }

  let checkInPrompt: string | undefined;
  if (config.style === 'conversation' && pageIndex < totalPages - 1 && steering !== 'understood') {
    checkInPrompt = 'Does this make sense so far, or would you like an example before we continue?';
    parts.push(checkInPrompt);
  } else if (pageIndex === totalPages - 1) {
    checkInPrompt = 'That brings us to the final page. Feel free to ask any questions!';
    parts.push(checkInPrompt);
  }

  const fullText = parts.join(' ').replace(/\s+/g, ' ').trim();
  return {
    fullText,
    segments: splitIntoCaptionSegments(fullText),
    checkInPrompt
  };
}
