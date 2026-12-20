import JSZip from 'jszip';
import { XMLParser } from 'fast-xml-parser';
import {
  DocumentPage,
  DocumentSourceType,
  LibraryDocument,
  LibraryDocumentSchema,
  createDefaultPresenterConfig,
  deckToDocumentPages,
  extractQuestionsFromPages,
  extractTopicsFromPages
} from '@deckforge/ai';
import { Deck } from '@deckforge/doc-model';
import { importPptxToDeck } from '../pptx/importPptx.js';
import { XmlRecord, asArray, asRecord, normalizeXmlTree, strAttr } from '../pptx/xmlHelpers.js';

export const MODULE_A_MAX_BYTES = 200 * 1024 * 1024;
export const MODULE_B_MAX_BYTES = 25 * 1024 * 1024;
export const MODULE_B_MAX_FILES = 20;

export interface RawDocumentInput {
  name: string;
  data: Uint8Array;
  mimeType?: string;
}

function nextDocId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).substring(2, 10)}`;
}

function makeShareToken(): string {
  return Math.random().toString(36).substring(2, 10) + Math.random().toString(36).substring(2, 6);
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function detectSourceType(name: string, mimeType?: string): DocumentSourceType | null {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'pptx' || mimeType?.includes('presentationml')) return 'pptx';
  if (ext === 'pdf' || mimeType === 'application/pdf') return 'pdf';
  if (ext === 'docx' || mimeType?.includes('wordprocessingml')) return 'docx';
  if (ext === 'md' || ext === 'markdown') return 'md';
  if (ext === 'txt' || mimeType === 'text/plain') return 'txt';
  if (
    ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext) ||
    mimeType?.startsWith('image/')
  ) {
    return 'image';
  }
  return null;
}

function extractBulletsFromLines(lines: string[]): string[] {
  return lines
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .map((l) => l.replace(/^(?:•|-|\*|\d+[.)])\s+/, '').trim())
    .filter((l) => l.length > 2 && l.length <= 160)
    .slice(0, 8);
}

function splitTextIntoPages(text: string, fallbackTitle: string): DocumentPage[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return [
      {
        pageNumber: 1,
        title: fallbackTitle,
        text: '',
        notes: '',
        bullets: []
      }
    ];
  }

  // Split by Markdown top-level / second-level headings when present
  const sections = normalized.split(/\n(?=#{1,2}\s+)/);
  const pages: DocumentPage[] = [];

  for (const section of sections) {
    const trimmed = section.trim();
    if (!trimmed) continue;

    if (trimmed.length <= 1800) {
      const lines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean);
      const firstLine = lines[0]?.replace(/^#+\s*/, '').trim() || fallbackTitle;
      pages.push({
        pageNumber: pages.length + 1,
        title: firstLine.slice(0, 80),
        text: trimmed,
        notes: '',
        bullets: extractBulletsFromLines(lines.slice(1))
      });
    } else {
      // Chunk large section by paragraphs (~1400 chars per page)
      const paragraphs = trimmed.split(/\n{2,}/);
      let chunk = '';
      for (const para of paragraphs) {
        if (chunk.length + para.length > 1400 && chunk.length > 0) {
          const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean);
          pages.push({
            pageNumber: pages.length + 1,
            title: lines[0]?.replace(/^#+\s*/, '').slice(0, 80) || fallbackTitle,
            text: chunk.trim(),
            notes: '',
            bullets: extractBulletsFromLines(lines)
          });
          chunk = para;
        } else {
          chunk = chunk ? `${chunk}\n\n${para}` : para;
        }
      }
      if (chunk.trim()) {
        const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean);
        pages.push({
          pageNumber: pages.length + 1,
          title: lines[0]?.replace(/^#+\s*/, '').slice(0, 80) || fallbackTitle,
          text: chunk.trim(),
          notes: '',
          bullets: extractBulletsFromLines(lines)
        });
      }
    }
  }

  return pages.length > 0
    ? pages
    : [{ pageNumber: 1, title: fallbackTitle, text: normalized, notes: '', bullets: [] }];
}

async function parseDocxToPages(data: Uint8Array, title: string): Promise<DocumentPage[]> {
  const zip = await JSZip.loadAsync(data);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('Invalid .docx file: missing word/document.xml');
  }

  const xmlText = await docFile.async('string');
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    removeNSPrefix: false,
    trimValues: false,
    parseTagValue: false
  });
  const parsed = asRecord(normalizeXmlTree(parser.parse(xmlText)));
  const body = asRecord(asRecord(parsed?.document)?.body);
  const paragraphs = asArray<XmlRecord>(body?.p);

  const lines: string[] = [];
  for (const p of paragraphs) {
    const pStyle = strAttr(asRecord(asRecord(p.pPr)?.pStyle), 'val') ?? '';
    const runs = asArray<XmlRecord>(p.r);
    let pText = '';
    for (const r of runs) {
      const t = r.t;
      if (typeof t === 'string') pText += t;
      else if (typeof t === 'number') pText += String(t);
      else if (asRecord(t) && typeof asRecord(t)?.['#text'] === 'string') {
        pText += String(asRecord(t)?.['#text']);
      }
    }
    const clean = pText.trim();
    if (!clean) continue;
    if (/^Heading1|Title$/i.test(pStyle)) {
      lines.push(`# ${clean}`);
    } else if (/^Heading2$/i.test(pStyle)) {
      lines.push(`## ${clean}`);
    } else {
      lines.push(clean);
    }
  }

  return splitTextIntoPages(lines.join('\n\n'), title);
}

async function parsePdfToPages(data: Uint8Array, title: string): Promise<DocumentPage[]> {
  const pdfjs = await import('pdfjs-dist');
  if (typeof window !== 'undefined' && !pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  }

  const loadingTask = pdfjs.getDocument({
    data: data.slice(),
    useWorkerFetch: false,
    isEvalSupported: false
  });
  const pdf = await loadingTask.promise;
  const pages: DocumentPage[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    // Group text items by approximate Y coordinate to preserve reading lines
    const lineBuckets = new Map<number, string[]>();
    for (const item of textContent.items) {
      if ('str' in item && item.str.trim()) {
        const yKey = Math.round(item.transform[5] / 4) * 4;
        const arr = lineBuckets.get(yKey) ?? [];
        arr.push(item.str);
        lineBuckets.set(yKey, arr);
      }
    }

    const sortedLines = Array.from(lineBuckets.entries())
      .sort((a, b) => b[0] - a[0])
      .map(([, words]) => words.join(' ').replace(/\s+/g, ' ').trim())
      .filter(Boolean);

    let imageDataUrl: string | undefined;
    if (typeof document !== 'undefined') {
      try {
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport }).promise;
          imageDataUrl = canvas.toDataURL('image/png');
        }
      } catch {
        // Fallback to text rendering if canvas rendering fails in headless/DOM-less env
      }
    }

    const pageTitle = sortedLines[0]?.slice(0, 80) || `${title} — Page ${pageNum}`;
    pages.push({
      pageNumber: pageNum,
      title: pageTitle,
      text: sortedLines.join('\n'),
      notes: '',
      bullets: extractBulletsFromLines(sortedLines.slice(1)),
      imageDataUrl
    });
  }

  return pages.length > 0
    ? pages
    : [{ pageNumber: 1, title, text: '', notes: '', bullets: [] }];
}

function imageMimeFromName(name: string, fallback?: string): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  switch (ext) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'png':
      return 'image/png';
    default:
      return fallback && fallback.startsWith('image/') ? fallback : 'image/png';
  }
}

/**
 * Converts a Deckforge Deck directly into a LibraryDocument for AI Presentation Mode.
 */
export function createLibraryDocumentFromDeck(
  deck: Deck,
  fileSize = 0,
  sourceType: DocumentSourceType = 'deck'
): LibraryDocument {
  const now = new Date().toISOString();
  const id = deck.id || nextDocId('doc');
  const pages = deckToDocumentPages(deck);
  const topics = extractTopicsFromPages(pages);
  const questions = extractQuestionsFromPages(pages, topics);

  return LibraryDocumentSchema.parse({
    id,
    title: deck.title || 'Untitled presentation',
    sourceType,
    fileSize,
    pageCount: Math.max(1, pages.length),
    status: 'ready',
    createdAt: now,
    updatedAt: now,
    shareToken: makeShareToken(),
    deck,
    pages,
    topics,
    questions,
    presenterConfig: createDefaultPresenterConfig(id),
    progressPercent: 0
  });
}

/**
 * Ingests raw pasted text into a LibraryDocument with topic & question extraction.
 */
export function importPastedTextToLibraryDocument(
  rawText: string,
  customTitle?: string
): LibraryDocument {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Please paste some text before adding to your library.');
  }
  const firstLine = trimmed.split(/\r?\n/)[0]?.replace(/^#+\s*/, '').trim() ?? 'Pasted Notes';
  const title = customTitle?.trim() || firstLine.slice(0, 60) || 'Pasted Notes';
  const pages = splitTextIntoPages(trimmed, title);
  const topics = extractTopicsFromPages(pages);
  const questions = extractQuestionsFromPages(pages, topics);
  const now = new Date().toISOString();
  const id = nextDocId('doc');

  return LibraryDocumentSchema.parse({
    id,
    title,
    sourceType: 'paste',
    fileSize: new TextEncoder().encode(trimmed).byteLength,
    pageCount: pages.length,
    status: 'ready',
    createdAt: now,
    updatedAt: now,
    shareToken: makeShareToken(),
    pages,
    topics,
    questions,
    presenterConfig: createDefaultPresenterConfig(id),
    progressPercent: 0
  });
}

/**
 * Ingests one or more uploaded files (.pptx, .pdf, .docx, .md, .txt, images) into a LibraryDocument.
 */
export async function importFilesToLibraryDocument(
  files: RawDocumentInput[],
  options: { customTitle?: string; maxBatchBytes?: number } = {}
): Promise<LibraryDocument> {
  if (files.length === 0) {
    throw new Error('Please choose at least one file to upload.');
  }
  if (files.length > MODULE_B_MAX_FILES) {
    throw new Error(`You can upload up to ${MODULE_B_MAX_FILES} files at once.`);
  }

  const totalBytes = files.reduce((acc, f) => acc + f.data.byteLength, 0);
  const maxBytes = options.maxBatchBytes ?? MODULE_B_MAX_BYTES;
  if (totalBytes > maxBytes) {
    throw new Error(
      `Selected files exceed the ${Math.round(maxBytes / (1024 * 1024))} MB limit.`
    );
  }

  const primary = files[0]!;
  const sourceType = detectSourceType(primary.name, primary.mimeType);
  if (!sourceType) {
    throw new Error(`Unsupported file format: ${primary.name}`);
  }

  const baseTitle =
    options.customTitle?.trim() ||
    primary.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() ||
    'Untitled Document';

  const now = new Date().toISOString();
  const id = nextDocId('doc');

  // Single or multi-image batch -> 1 page per image
  if (sourceType === 'image' || (files.length > 1 && files.every((f) => detectSourceType(f.name, f.mimeType) === 'image'))) {
    const pages: DocumentPage[] = files.map((file, idx) => {
      const mime = imageMimeFromName(file.name, file.mimeType);
      const imageDataUrl = `data:${mime};base64,${uint8ArrayToBase64(file.data)}`;
      return {
        pageNumber: idx + 1,
        title: file.name.replace(/\.[^.]+$/, ''),
        text: `Image page ${idx + 1}: ${file.name}`,
        notes: '',
        bullets: [`Uploaded image: ${file.name}`],
        imageDataUrl
      };
    });

    const topics = extractTopicsFromPages(pages);
    const questions = extractQuestionsFromPages(pages, topics);

    return LibraryDocumentSchema.parse({
      id,
      title: baseTitle,
      fileName: primary.name,
      sourceType: 'image',
      fileSize: totalBytes,
      pageCount: pages.length,
      status: 'ready',
      createdAt: now,
      updatedAt: now,
      shareToken: makeShareToken(),
      pages,
      topics,
      questions,
      presenterConfig: createDefaultPresenterConfig(id),
      progressPercent: 0
    });
  }

  if (sourceType === 'pptx') {
    const { deck } = await importPptxToDeck(primary.data, { titleOverride: baseTitle });
    const doc = createLibraryDocumentFromDeck(deck, totalBytes, 'pptx');
    return {
      ...doc,
      fileName: primary.name
    };
  }

  let pages: DocumentPage[];
  if (sourceType === 'pdf') {
    pages = await parsePdfToPages(primary.data, baseTitle);
  } else if (sourceType === 'docx') {
    pages = await parseDocxToPages(primary.data, baseTitle);
  } else {
    const decoded = new TextDecoder().decode(primary.data);
    pages = splitTextIntoPages(decoded, baseTitle);
  }

  const topics = extractTopicsFromPages(pages);
  const questions = extractQuestionsFromPages(pages, topics);

  return LibraryDocumentSchema.parse({
    id,
    title: baseTitle,
    fileName: primary.name,
    sourceType,
    fileSize: totalBytes,
    pageCount: pages.length,
    status: 'ready',
    createdAt: now,
    updatedAt: now,
    shareToken: makeShareToken(),
    pages,
    topics,
    questions,
    presenterConfig: createDefaultPresenterConfig(id),
    progressPercent: 0
  });
}
