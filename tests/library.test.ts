import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/db';
import { pickLanguage, songCount } from '../src/i18n';
import * as lib from '../src/library';
import { imageType } from '../src/tags';
import type { Song } from '../src/types';

const { library } = lib;

async function song(id: string, extra: Partial<Song> = {}): Promise<Song> {
  const s: Song = {
    id, fileId: `file-${id}`, folderId: null, title: id, artist: '', album: '', duration: 1, fileName: `${id}.mp3`,
    size: 1, addedAt: library.get().songs.length, fav: false, ...extra,
  };
  await (await db).put('songs', s);
  await (await db).put('files', new Blob(['x']), s.fileId);
  library.set({ songs: [...library.get().songs, s] });
  return s;
}
const byId = (id: string) => library.get().songs.find((s) => s.id === id);
const queue = (id: string) => lib.queueFor(byId(id)!);

beforeEach(async () => {
  for (const store of ['songs', 'folders', 'files'] as const) await (await db).clear(store);
  library.set({ songs: [], folders: [], sort: 'oldest' });
});

describe('queue', () => {
  it('keeps folders and loose songs apart', async () => {
    const f = await lib.createFolder('Demos');
    await song('a');
    await song('b', { folderId: f.id });
    await song('c');
    await song('d', { folderId: f.id });
    expect(queue('a')).toEqual(['a', 'c']);
    expect(queue('b')).toEqual(['b', 'd']);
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

it('folders follow the newest/oldest switch', () => {
  const f = (name: string, createdAt: number) => ({ id: name, name, createdAt });
  const names = (sort: 'newest' | 'oldest') => lib.sortFolders([f('a', 2), f('b', 3), f('c', 1)], sort).map((x) => x.name);
  expect(names('newest')).toEqual(['b', 'a', 'c']);
  expect(names('oldest')).toEqual(['c', 'a', 'b']);
});

it('a folder shows one cover, or four when it mixes albums', async () => {
  const covers = (...sizes: number[]) =>
    lib.folderCovers(sizes.map((n) => ({ cover: n ? new Blob(['x'.repeat(n)]) : undefined }) as Song)).map((b) => b.size);
  expect(covers(0, 5, 5)).toEqual([5]);
  expect(covers(1, 2, 3)).toEqual([1]);
  expect(covers(1, 2, 2, 3, 4, 5)).toEqual([1, 2, 3, 4]);
  expect(covers(0, 0)).toEqual([]);
});

it('deletes the whole library', async () => {
  const a = await lib.createFolder('A');
  await song('x', { folderId: a.id });
  await song('y');
  await lib.deleteEverything();
  expect(library.get()).toMatchObject({ songs: [], folders: [] });
  for (const store of ['songs', 'folders', 'files'] as const) expect(await (await db).count(store)).toBe(0);
});

it('a copied song keeps its audio after the original is deleted', async () => {
  await lib.copySong((await song('a')).id, null);
  await lib.deleteSongs([byId('a')!]);
  expect(library.get().songs).toHaveLength(1);
  expect(await (await db).getAllKeys('files')).toEqual(['file-a']);
});

it('counts the audio shared by copies only once', async () => {
  const cover = new Blob(['12345']);
  const a = await song('a', { size: 100, cover });
  const b = await song('b', { size: 30 });
  expect(lib.librarySize([a, { ...a, id: 'copy' }, b])).toBe(100 + 30 + 2 * 5);
});

it('recognises an album among picked songs', async () => {
  const a = await song('a', { album: 'X' });
  const b = await song('b', { album: 'X' });
  expect(lib.commonAlbum([a, b])).toBe('X');
  expect(lib.commonAlbum([a])).toBeNull();
  expect(lib.commonAlbum([a, await song('c', { album: 'Y' })])).toBeNull();
  expect(lib.commonAlbum([await song('d'), await song('e')])).toBeNull();
});

it('finds the cover picture of an album folder', () => {
  const pick = (...names: string[]) => lib.pickCoverFile(names.map((name) => ({ name })))?.name;
  expect(pick('back.jpg', 'Folder.jpg')).toBe('Folder.jpg');
  expect(pick('scan.png')).toBe('scan.png');
  expect(pick('1.png', '2.png')).toBeUndefined();
});

it('trusts the bytes of a picture, not its label', () => {
  expect(imageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
  expect(imageType(new TextEncoder().encode('RIFF1234WEBP'))).toBe('image/webp');
  expect(imageType(new Uint8Array([1, 2, 3]))).toBeNull();
});

it('follows the phone language and falls back to English', () => {
  expect(pickLanguage(['sk-SK', 'en'])).toBe('sk');
  expect(pickLanguage(['de-DE', 'cs-CZ'])).toBe('cs');
  expect(pickLanguage(['de-DE'])).toBe('en');
  expect([1, 3, 5].map((n) => songCount(n, 'sk'))).toEqual(['1 skladba', '3 skladby', '5 skladieb']);
});
