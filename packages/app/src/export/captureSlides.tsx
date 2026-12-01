import { createRoot } from 'react-dom/client';
import type { Deck, Slide } from '@deckforge/doc-model';
import { SlideRenderer } from '@deckforge/renderer';
import {
  captureDomSlideToPngDataUrl,
  resolveImageForExport,
  type ResolvedImage
} from '@deckforge/exporters';

/**
 * Pre-resolves external image URLs on a slide to data URLs so offscreen DOM-to-PNG
 * capture using SlideRenderer does not fail due to cross-origin canvas tainting.
 */
async function resolveSlideImages(
  slide: Slide,
  cache: Map<string, ResolvedImage | null>
): Promise<Slide> {
  let changed = false;
  const updatedElements = { ...slide.elements };

  for (const [id, el] of Object.entries(slide.elements)) {
    if (el.type === 'image' && /^https?:\/\//i.test(el.src)) {
      const res = await resolveImageForExport(el.src, cache, {
        fetchImages: true,
        timeoutMs: 4000
      });
      if (res.image) {
        updatedElements[id] = { ...el, src: res.image.dataUrl };
        changed = true;
      }
    }
  }

  return changed ? { ...slide, elements: updatedElements } : slide;
}

function nextAnimationFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

async function waitForImages(container: HTMLElement): Promise<void> {
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
        setTimeout(done, 2500);
      });
    })
  );
}

/**
 * Renders every slide in the deck using the single shared `<SlideRenderer mode="export" />`
 * component and captures each slide to a high-DPI PNG Data URL.
 */
export async function captureDeckSlidesToPngDataUrls(
  deck: Deck,
  options: {
    pixelRatio?: number;
    onProgress?: (current: number, total: number) => void;
  } = {}
): Promise<Array<{ index: number; slideId: string; dataUrl: string }>> {
  const pixelRatio = options.pixelRatio ?? 2;
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.position = 'fixed';
  host.style.left = '-100000px';
  host.style.top = '0';
  host.style.width = `${deck.width}px`;
  host.style.height = `${deck.height}px`;
  host.style.overflow = 'hidden';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '-1';
  document.body.appendChild(host);

  const root = createRoot(host);
  const imageCache = new Map<string, ResolvedImage | null>();
  const results: Array<{ index: number; slideId: string; dataUrl: string }> = [];
  const total = deck.slideOrder.length;

  try {
    for (let i = 0; i < total; i++) {
      const slideId = deck.slideOrder[i]!;
      const rawSlide = deck.slides[slideId];
      if (!rawSlide) continue;

      const slide = await resolveSlideImages(rawSlide, imageCache);

      root.render(
        <div
          style={{
            width: `${deck.width}px`,
            height: `${deck.height}px`,
            backgroundColor: slide.background
          }}
        >
          <SlideRenderer slide={slide} theme={deck.theme} mode="export" scale={1} />
        </div>
      );

      await nextAnimationFrame();
      await waitForImages(host);

      const stageNode =
        (host.querySelector('[data-testid="slide-stage"]') as HTMLElement | null) ?? host;
      const dataUrl = await captureDomSlideToPngDataUrl(stageNode, {
        pixelRatio,
        backgroundColor: slide.background
      });

      results.push({ index: i, slideId, dataUrl });
      options.onProgress?.(i + 1, total);
    }
  } finally {
    root.unmount();
    host.remove();
  }

  return results;
}
