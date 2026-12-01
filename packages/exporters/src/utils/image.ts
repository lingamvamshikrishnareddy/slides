export interface ResolvedImage {
  /** Base64 data URI string accepted by pptxgenjs (e.g. 'data:image/png;base64,...') */
  dataUrl: string;
  mimeType: string;
}

const SUPPORTED_PPTX_MIMES = new Set(['image/png', 'image/jpeg', 'image/gif']);

function uint8ArrayToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function normalizeMimeType(mime: string): string {
  const lower = mime.split(';')[0]!.trim().toLowerCase();
  if (lower === 'image/jpg') return 'image/jpeg';
  return lower;
}

/**
 * Resolves an image `src` (data URL or http/https URL) into a validated base64 data URL
 * suitable for OOXML embedding or offline PDF/image capture.
 */
export async function resolveImageForExport(
  src: string,
  cache: Map<string, ResolvedImage | null>,
  options: { fetchImages: boolean; timeoutMs: number }
): Promise<{ image: ResolvedImage | null; reason?: 'fetch_failed' | 'unsupported_format' }> {
  if (!src) return { image: null, reason: 'fetch_failed' };

  if (cache.has(src)) {
    const cached = cache.get(src) ?? null;
    return cached ? { image: cached } : { image: null, reason: 'fetch_failed' };
  }

  // Case 1: Data URL
  if (src.startsWith('data:')) {
    const match = /^data:([^;,]+)(;base64)?,(.*)$/is.exec(src);
    if (!match) {
      cache.set(src, null);
      return { image: null, reason: 'unsupported_format' };
    }
    const mimeType = normalizeMimeType(match[1]!);
    const isBase64 = Boolean(match[2]);
    const payload = match[3]!;

    if (!SUPPORTED_PPTX_MIMES.has(mimeType)) {
      cache.set(src, null);
      return { image: null, reason: 'unsupported_format' };
    }

    if (isBase64) {
      const normalized = `data:${mimeType};base64,${payload.replace(/\s+/g, '')}`;
      const resolved: ResolvedImage = { dataUrl: normalized, mimeType };
      cache.set(src, resolved);
      return { image: resolved };
    }

    // URL-encoded non-base64 data URI -> encode to base64
    const decoded = decodeURIComponent(payload);
    const bytes = new TextEncoder().encode(decoded);
    const resolved: ResolvedImage = {
      dataUrl: `data:${mimeType};base64,${uint8ArrayToBase64(bytes)}`,
      mimeType
    };
    cache.set(src, resolved);
    return { image: resolved };
  }

  // Case 2: HTTP/HTTPS URL
  if (/^https?:\/\//i.test(src)) {
    if (!options.fetchImages || typeof fetch !== 'function') {
      cache.set(src, null);
      return { image: null, reason: 'fetch_failed' };
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), options.timeoutMs) : null;

    try {
      const res = await fetch(src, {
        mode: 'cors',
        signal: controller?.signal
      });
      if (!res.ok) {
        cache.set(src, null);
        return { image: null, reason: 'fetch_failed' };
      }
      const contentTypeHeader = res.headers.get('content-type') || 'image/png';
      const mimeType = normalizeMimeType(contentTypeHeader);
      if (!SUPPORTED_PPTX_MIMES.has(mimeType)) {
        // Many CDNs serve image/webp; check URL or fallback warning
        cache.set(src, null);
        return { image: null, reason: 'unsupported_format' };
      }
      const buf = new Uint8Array(await res.arrayBuffer());
      if (buf.byteLength === 0) {
        cache.set(src, null);
        return { image: null, reason: 'fetch_failed' };
      }
      const resolved: ResolvedImage = {
        dataUrl: `data:${mimeType};base64,${uint8ArrayToBase64(buf)}`,
        mimeType
      };
      cache.set(src, resolved);
      return { image: resolved };
    } catch {
      cache.set(src, null);
      return { image: null, reason: 'fetch_failed' };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  cache.set(src, null);
  return { image: null, reason: 'unsupported_format' };
}
