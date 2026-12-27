import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { providerOfLink } from '../src/cloud';
import { driveIdFromLink } from '../src/cloud/drive';
import { headerJson } from '../src/cloud/dropbox';
import { cacheGet, cachePut, db } from '../src/db';
import { pickLanguage, songCount } from '../src/i18n';
import * as lib from '../src/library';
import type { Song } from '../src/types';

const { library } = lib;

async function song(id: string, extra: Partial<Song> = {}): Promise<Song> {
  const s: Song = {
    id, fileId: `file-${id}`, folderId: null, title: id, artist: '', album: '', duration: 1, fileName: `${id}.mp3`,
    size: 1, addedAt: library.get().songs.length, fav: false, origin: null, cloudKey: null, remote: null, ...extra,
  };
  await (await db).put('songs', s);
  await (await db).put('files', new Blob(['x']), s.fileId);
  library.set({ songs: [...library.get().songs, s] });
  return s;
}
const byId = (id: string) => library.get().songs.find((s) => s.id === id);
const queue = (id: string) => lib.queueFor(lib.trackOfSong(byId(id)!));

beforeEach(async () => {
  for (const store of ['songs', 'folders', 'files', 'cloud', 'cache'] as const) await (await db).clear(store);
  library.set({ songs: [], folders: [], cloud: [], sort: 'oldest' });
});

describe('queue', () => {
  it('keeps folders and loose songs apart', async () => {
    const f = await lib.createFolder('Demos');
    await song('a');
    await song('b', { folderId: f.id });
    await song('c');
    await song('d', { folderId: f.id });
    expect(queue('a')).toEqual(['local:a', 'local:c']);
    expect(queue('b')).toEqual(['local:b', 'local:d']);
  });
});

describe('folders', () => {
  it('joins folders when renamed to an existing name', async () => {
    const a = await lib.createFolder('A');
    const b = await lib.createFolder('B');
    await song('x', { folderId: a.id });
    expect((await lib.renameFolder(a.id, 'b')).id).toBe(b.id);
    expect(library.get().folders).toHaveLength(1);
    expect(byId('x')!.folderId).toBe(b.id);
    expect((await (await db).get('songs', 'x'))!.folderId).toBe(b.id);
  });

  it('deletes its songs and their audio', async () => {
    const a = await lib.createFolder('A');
    await song('x', { folderId: a.id });
    await song('y');
    await lib.deleteFolder(a.id);
    expect(library.get().songs.map((s) => s.id)).toEqual(['y']);
    expect(await (await db).getAllKeys('files')).toEqual(['file-y']);
  });
});

describe('downloads from cloud', () => {
  it('a copy survives removing the download, and the cloud file is free again', async () => {
    await song('d', { cloudKey: 'dropbox:1', origin: 'dropbox' });
    await lib.copySong('d', null);
    expect(lib.downloadedCopy('dropbox:1')!.id).toBe('d');
    await lib.removeDownload('dropbox:1');
    expect(lib.downloadedCopy('dropbox:1')).toBeUndefined();
    expect(library.get().songs).toHaveLength(1);
    expect(await (await db).getAllKeys('files')).toEqual(['file-d']); // the copy still needs it
  });

  it('"delete all downloads" leaves own songs, even ones uploaded for sharing', async () => {
    await song('mine', { remote: { provider: 'drive', id: '9' } });
    await song('d', { cloudKey: 'drive:2', origin: 'drive' });
    await lib.deleteAllDownloads();
    expect(library.get().songs.map((s) => s.id)).toEqual(['mine']);
  });
});

it('the cache drops the least recently used songs first', async () => {
  const now = vi.spyOn(Date, 'now');
  const blob = () => new Blob(['1234567890']);
  now.mockReturnValue(1); await cachePut('a', blob(), 25);
  now.mockReturnValue(2); await cachePut('b', blob(), 25);
  now.mockReturnValue(3); await cacheGet('a');
  now.mockReturnValue(4); await cachePut('c', blob(), 25);
  now.mockRestore();
  expect(await (await db).getAllKeys('cache')).toEqual(['a', 'c']);
});

it('recognises cloud links', () => {
  expect(providerOfLink('https://www.dropbox.com/scl/fi/abc/demo.mp3?rlkey=1&dl=0')).toBe('dropbox');
  expect(providerOfLink('https://drive.google.com/file/d/1AbC/view')).toBe('drive');
  expect(providerOfLink('https://evil-dropbox.com/x')).toBeNull();
  expect(providerOfLink('nonsense')).toBeNull();
  expect(driveIdFromLink(new URL('https://drive.google.com/file/d/1Ab-C_/view?usp=sharing'))).toBe('1Ab-C_');
  expect(driveIdFromLink(new URL('https://drive.google.com/open?id=xyz'))).toBe('xyz');
});

it('escapes accents in HTTP headers', () => {
  expect(headerJson({ path: '/Pieseň' })).toBe('{"path":"/Piese\\u0148"}');
});

it('follows the phone language and falls back to English', () => {
  expect(pickLanguage(['sk-SK', 'en'])).toBe('sk');
  expect(pickLanguage(['de-DE', 'cs-CZ'])).toBe('cs');
  expect(pickLanguage(['de-DE'])).toBe('en');
  expect([1, 3, 5].map((n) => songCount(n, 'sk'))).toEqual(['1 skladba', '3 skladby', '5 skladieb']);
});
