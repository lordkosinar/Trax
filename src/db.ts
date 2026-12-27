import { openDB, type DBSchema } from 'idb';
import type { CloudItem, Folder, Song } from './types';

interface TraxDB extends DBSchema {
  songs: { key: string; value: Song };
  folders: { key: string; value: Folder };
  cloud: { key: string; value: CloudItem };
  files: { key: string; value: Blob };
  /** Cloud songs that were only streamed; the least recently used go first. */
  cache: { key: string; value: { blob: Blob; lastUsed: number } };
  kv: { key: string; value: unknown };
}

export const db = openDB<TraxDB>('trax', 1, {
  upgrade(d) {
    d.createObjectStore('songs', { keyPath: 'id' });
    d.createObjectStore('folders', { keyPath: 'id' });
    d.createObjectStore('cloud', { keyPath: 'key' });
    d.createObjectStore('files');
    d.createObjectStore('cache');
    d.createObjectStore('kv');
  },
});

export const CACHE_LIMIT = 500 * 1024 * 1024;

export async function cacheGet(key: string): Promise<Blob | undefined> {
  const d = await db;
  const hit = await d.get('cache', key);
  if (hit) await d.put('cache', { ...hit, lastUsed: Date.now() }, key);
  return hit?.blob;
}

export async function cachePut(key: string, blob: Blob, limit = CACHE_LIMIT) {
  const tx = (await db).transaction('cache', 'readwrite');
  await tx.store.put({ blob, lastUsed: Date.now() }, key);
  const entries: { key: string; size: number; lastUsed: number }[] = [];
  for (let c = await tx.store.openCursor(); c; c = await c.continue()) {
    entries.push({ key: c.key, size: c.value.blob.size, lastUsed: c.value.lastUsed });
  }
  let total = entries.reduce((sum, e) => sum + e.size, 0);
  entries.sort((a, b) => a.lastUsed - b.lastUsed);
  for (const e of entries) {
    if (total <= limit) break;
    if (e.key === key) continue;
    await tx.store.delete(e.key);
    total -= e.size;
  }
  await tx.done;
}
