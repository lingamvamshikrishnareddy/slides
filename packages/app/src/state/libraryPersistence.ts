import {
  LibraryDocument,
  LibraryDocumentSchema,
  LiveSession,
  LiveSessionSchema
} from '@deckforge/ai';

const DB_NAME = 'deckforge-workspace-db';
const DB_VERSION = 1;
const STORE_DOCS = 'library_docs';
const STORE_SESSIONS = 'live_sessions';
const FALLBACK_DOCS_KEY = 'deckforge:library_docs:v1';
const FALLBACK_SESSIONS_KEY = 'deckforge:live_sessions:v1';
const PROFILE_KEY = 'deckforge:profile:v1';

export interface UserStudyProfile {
  displayName: string;
  geminiApiKey?: string;
}

function openLibraryDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window) || !window.indexedDB) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_DOCS)) {
          db.createObjectStore(STORE_DOCS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
          db.createObjectStore(STORE_SESSIONS, { keyPath: 'sessionId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadLibraryDocuments(): Promise<LibraryDocument[]> {
  const db = await openLibraryDb();
  if (db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_DOCS, 'readonly');
        const req = tx.objectStore(STORE_DOCS).getAll();
        req.onsuccess = () => {
          const items = Array.isArray(req.result) ? req.result : [];
          const valid: LibraryDocument[] = [];
          for (const raw of items) {
            const parsed = LibraryDocumentSchema.safeParse(raw);
            if (parsed.success) valid.push(parsed.data);
          }
          valid.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          resolve(valid);
        };
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  try {
    const raw = window.localStorage.getItem(FALLBACK_DOCS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as unknown[];
    if (!Array.isArray(arr)) return [];
    return arr
      .map((item) => LibraryDocumentSchema.safeParse(item))
      .filter((r): r is { success: true; data: LibraryDocument } => r.success)
      .map((r) => r.data);
  } catch {
    return [];
  }
}

export async function saveLibraryDocument(doc: LibraryDocument): Promise<void> {
  const validated = LibraryDocumentSchema.parse(doc);
  const db = await openLibraryDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_DOCS, 'readwrite');
        tx.objectStore(STORE_DOCS).put(validated);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    return;
  }

  try {
    const existing = await loadLibraryDocuments();
    const next = [validated, ...existing.filter((d) => d.id !== validated.id)];
    window.localStorage.setItem(FALLBACK_DOCS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors in fallback mode
  }
}

export async function deleteLibraryDocument(docId: string): Promise<void> {
  const db = await openLibraryDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_DOCS, 'readwrite');
        tx.objectStore(STORE_DOCS).delete(docId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    return;
  }

  try {
    const existing = await loadLibraryDocuments();
    const next = existing.filter((d) => d.id !== docId);
    window.localStorage.setItem(FALLBACK_DOCS_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
}

export async function loadLiveSessions(): Promise<LiveSession[]> {
  const db = await openLibraryDb();
  if (db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_SESSIONS, 'readonly');
        const req = tx.objectStore(STORE_SESSIONS).getAll();
        req.onsuccess = () => {
          const items = Array.isArray(req.result) ? req.result : [];
          const valid: LiveSession[] = [];
          for (const raw of items) {
            const parsed = LiveSessionSchema.safeParse(raw);
            if (parsed.success) valid.push(parsed.data);
          }
          valid.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
          resolve(valid);
        };
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  try {
    const raw = window.localStorage.getItem(FALLBACK_SESSIONS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as unknown[];
    if (!Array.isArray(arr)) return [];
    return arr
      .map((item) => LiveSessionSchema.safeParse(item))
      .filter((r): r is { success: true; data: LiveSession } => r.success)
      .map((r) => r.data);
  } catch {
    return [];
  }
}

export async function saveLiveSession(session: LiveSession): Promise<void> {
  const validated = LiveSessionSchema.parse(session);
  const db = await openLibraryDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_SESSIONS, 'readwrite');
        tx.objectStore(STORE_SESSIONS).put(validated);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    return;
  }

  try {
    const existing = await loadLiveSessions();
    const next = [validated, ...existing.filter((s) => s.sessionId !== validated.sessionId)];
    window.localStorage.setItem(FALLBACK_SESSIONS_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
}

export function loadUserStudyProfile(): UserStudyProfile {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { displayName: 'Presenter' };
    }
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return { displayName: 'Presenter' };
    const parsed = JSON.parse(raw) as Partial<UserStudyProfile>;
    return {
      displayName: typeof parsed.displayName === 'string' && parsed.displayName.trim() ? parsed.displayName : 'Presenter',
      geminiApiKey: typeof parsed.geminiApiKey === 'string' ? parsed.geminiApiKey : undefined
    };
  } catch {
    return { displayName: 'Presenter' };
  }
}

export function saveUserStudyProfile(profile: UserStudyProfile): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    }
  } catch {
    // Ignore
  }
}

/**
 * Generates a shareable URL for a LibraryDocument. For compact documents (< 18 KB JSON),
 * embeds a UTF-8 safe base64 snapshot in the URL hash so the link opens on any browser/device.
 */
export function buildShareLink(doc: LibraryDocument): { url: string; portable: boolean } {
  if (typeof window === 'undefined') {
    return { url: `?share=${encodeURIComponent(doc.shareToken)}`, portable: false };
  }
  const base = `${window.location.origin}${window.location.pathname}?share=${encodeURIComponent(doc.shareToken)}`;
  try {
    // Strip heavy imageDataUrl payloads if needed for portability check
    const compactPayload = JSON.stringify(doc);
    if (compactPayload.length < 18000) {
      const bytes = new TextEncoder().encode(compactPayload);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) {
        bin += String.fromCharCode(bytes[i]!);
      }
      const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      return { url: `${base}#doc=${b64}`, portable: true };
    }
  } catch {
    // Fallback to token-only URL
  }
  return { url: base, portable: false };
}

export function decodeSharedDocumentFromHash(hash: string): LibraryDocument | null {
  try {
    const match = /doc=([A-Za-z0-9_-]+)/.exec(hash);
    if (!match) return null;
    const b64 = match[1]!.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    const jsonStr = new TextDecoder().decode(bytes);
    const parsed = LibraryDocumentSchema.safeParse(JSON.parse(jsonStr));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
