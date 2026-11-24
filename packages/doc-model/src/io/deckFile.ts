import JSZip from 'jszip';
import * as Y from 'yjs';
import { Deck, DeckSchema } from '../schema/index.js';
import { deckJsonToYDoc, yDocToDeckJson } from '../yjs/doc.js';

export async function exportDeckZip(deck: Deck, yDoc: Y.Doc): Promise<Uint8Array> {
  const zip = new JSZip();

  const manifest = {
    format: 'deckforge',
    schemaVersion: deck.schemaVersion,
    id: deck.id,
    title: deck.title,
    createdAt: new Date().toISOString()
  };

  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  zip.file('deck.json', JSON.stringify(deck, null, 2));

  const yUpdate = Y.encodeStateAsUpdate(yDoc);
  zip.file('snapshot.bin', yUpdate);

  return await zip.generateAsync({ type: 'uint8array' });
}

export async function importDeckZip(data: Uint8Array): Promise<{ deck: Deck; yDoc: Y.Doc }> {
  const zip = await JSZip.loadAsync(data);

  const manifestFile = zip.file('manifest.json');
  if (!manifestFile) {
    throw new Error('Invalid .deck file: missing manifest.json');
  }

  const snapshotFile = zip.file('snapshot.bin');
  const deckJsonFile = zip.file('deck.json');

  const yDoc = new Y.Doc();

  if (snapshotFile) {
    const bin = await snapshotFile.async('uint8array');
    Y.applyUpdate(yDoc, bin);
    const deck = yDocToDeckJson(yDoc);
    return { deck, yDoc };
  } else if (deckJsonFile) {
    const rawJson = await deckJsonFile.async('string');
    const deck = DeckSchema.parse(JSON.parse(rawJson));
    deckJsonToYDoc(deck, yDoc);
    return { deck, yDoc };
  }

  throw new Error('Invalid .deck file: contains neither snapshot.bin nor deck.json');
}
