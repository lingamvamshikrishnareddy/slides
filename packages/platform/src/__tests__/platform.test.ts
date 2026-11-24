import { describe, it, expect, beforeEach } from 'vitest';
import { WebPlatformAdapter } from '../web.js';

describe('WebPlatformAdapter', () => {
  let adapter: WebPlatformAdapter;

  beforeEach(() => {
    adapter = new WebPlatformAdapter();
  });

  it('reports web platform', () => {
    expect(adapter.platform).toBe('web');
  });

  it('triggers download when saving file', async () => {
    const data = new Uint8Array([1, 2, 3]);
    const result = await adapter.saveFile('test.deck', data, 'application/zip');
    expect(result).toBe(true);
  });
});
