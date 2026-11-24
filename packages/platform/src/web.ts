import type { PlatformAdapter, PlatformFile } from './types.js';

export class WebPlatformAdapter implements PlatformAdapter {
  readonly platform = 'web' as const;

  async saveFile(filename: string, data: Uint8Array, mimeType: string): Promise<boolean> {
    try {
      if (typeof document === 'undefined') {
        return true;
      }
      const blob = new Blob([data as unknown as BlobPart], { type: mimeType });
      const url = typeof URL.createObjectURL === 'function' ? URL.createObjectURL(blob) : 'blob:mock';
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(url);
      }
      return true;
    } catch {
      return false;
    }
  }

  async openFile(accept: string): Promise<PlatformFile | null> {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = accept;
      input.style.display = 'none';

      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) {
          resolve(null);
          return;
        }
        const buffer = await file.arrayBuffer();
        resolve({
          name: file.name,
          data: new Uint8Array(buffer),
          mimeType: file.type
        });
        input.remove();
      };

      input.oncancel = () => {
        resolve(null);
        input.remove();
      };

      document.body.appendChild(input);
      input.click();
    });
  }

  async readClipboardText(): Promise<string> {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
      return await navigator.clipboard.readText();
    }
    return '';
  }

  async writeClipboardText(text: string): Promise<void> {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    }
  }
}
