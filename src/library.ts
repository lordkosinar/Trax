import { db } from './db';
import { createStore } from './store';
import { isAudioName, prepareCover, readTags, withAudioType } from './tags';
import type { Folder, Song, Sort } from './types';

interface LibraryState {
  ready: boolean;
  songs: Song[];
  folders: Folder[];
  sort: Sort;
  importing: { done: number; total: number } | null;
}

export const library = createStore<LibraryState>({
  ready: false,
  songs: [],
  folders: [],
  sort: 'newest',
  importing: null,
});

const { get, set } = library;
const newId = () => crypto.randomUUID();

export async function loadLibrary() {
  const d = await db;
  const [songs, folders, sort] = await Promise.all([
    d.getAll('songs'),
    d.getAll('folders'),
    d.get('kv', 'sort') as Promise<Sort | undefined>,
  ]);
  set({ ready: true, songs, folders, sort: sort ?? 'newest' });
}

export async function setSort(sort: Sort) {
  set({ sort });
  await (await db).put('kv', sort, 'sort');
}

export const findSong = (id: string) => get().songs.find((s) => s.id === id);

export function sortSongs(songs: Song[], sort: Sort): Song[] {
  const direction = sort === 'newest' ? -1 : 1;
  return [...songs].sort((a, b) => direction * (a.addedAt - b.addedAt) || a.title.localeCompare(b.title));
}

export function sortFolders(folders: Folder[], sort: Sort): Folder[] {
  const direction = sort === 'newest' ? -1 : 1;
  return [...folders].sort((a, b) => direction * (a.createdAt - b.createdAt) || a.name.localeCompare(b.name));
}

/** Pictures for a folder: its one cover, or four when it mixes songs from at least four albums. */
export function folderCovers(songs: Song[]): Blob[] {
  // Two copies of the same cover are separate objects, but have the same size in bytes.
  const different = new Map<number, Blob>();
  for (const { cover } of songs) if (cover && !different.has(cover.size)) different.set(cover.size, cover);
  const covers = [...different.values()];
  return covers.slice(0, covers.length < 4 ? 1 : 4);
}

/**
 * What plays together with a song. A folder is a playlist; songs without a folder
 * play only among themselves. Where the song was tapped does not matter.
 */
export const queueFor = (song: Song, s = get()): string[] =>
  sortSongs(s.songs.filter((x) => x.folderId === song.folderId), s.sort).map((x) => x.id);

export async function getAudio(id: string): Promise<Blob> {
  const song = findSong(id);
  const blob = song && (await (await db).get('files', song.fileId));
  if (!blob) throw new Error(`Missing audio of ${id}`);
  return blob;
}

async function patchSongs(ids: Set<string>, patch: Partial<Song>) {
  const songs = get().songs.map((s) => (ids.has(s.id) ? { ...s, ...patch } : s));
  set({ songs });
  const tx = (await db).transaction('songs', 'readwrite');
  await Promise.all([...songs.filter((s) => ids.has(s.id)).map((s) => tx.store.put(s)), tx.done]);
}

// ---------- Adding ----------

const COVER_NAME = /(cover|folder|front|album|artwork)[^/]*$/i;

/** Albums often carry their cover as a picture next to the songs instead of inside them. */
export function pickCoverFile<T extends { name: string }>(images: T[]): T | undefined {
  return images.find((f) => COVER_NAME.test(f.name)) ?? (images.length === 1 ? images[0] : undefined);
}

const parentOf = (file: File) => file.webkitRelativePath.split('/').at(-2) ?? '';
const directoryOf = (file: File) => file.webkitRelativePath.split('/').slice(0, -1).join('/');

let lastImport: Promise<unknown> = Promise.resolve();

/** Files picked as a whole folder land in a folder of the same name. Returns the new songs. Imports run one by one. */
export function importFiles(files: File[], folderId: string | null): Promise<Song[]> {
  const result = lastImport.then(() => runImport(files, folderId));
  lastImport = result.catch(() => {});
  return result;
}

async function runImport(files: File[], folderId: string | null): Promise<Song[]> {
  const audio = files
    .filter((f) => isAudioName(f.name) || f.type.startsWith('audio/'))
    // Added from last to first, so that "newest first" shows an album in its own order.
    .sort((a, b) => b.name.localeCompare(a.name, undefined, { numeric: true }));
  const images = files.filter((f) => /\.(jpe?g|png|webp)$/i.test(f.name) && !f.name.startsWith('.'));
  const covers = new Map<string, ReturnType<typeof prepareCover>>();
  const coverFor = (directory: string) => {
    if (!covers.has(directory)) {
      const image = pickCoverFile(images.filter((f) => directoryOf(f) === directory));
      covers.set(directory, image ? prepareCover(image) : Promise.resolve({}));
    }
    return covers.get(directory)!;
  };

  const added: Song[] = [];
  try {
    for (const file of audio) {
      set({ importing: { done: added.length + 1, total: audio.length } });
      const blob = withAudioType(file, file.name);
      const tags = await readTags(blob, file.name);
      const parent = parentOf(file);
      const song: Song = {
        ...tags,
        ...(tags.cover || !parent ? {} : await coverFor(directoryOf(file))),
        id: newId(),
        fileId: newId(),
        folderId: parent ? (await createFolder(parent)).id : folderId,
        fileName: file.name,
        size: blob.size,
        // Songs added in one go keep their order even within the same millisecond.
        addedAt: get().songs.reduce((latest, s) => Math.max(latest, s.addedAt + 1), Date.now()),
        fav: false,
      };
      const tx = (await db).transaction(['songs', 'files'], 'readwrite');
      await Promise.all([
        tx.objectStore('files').put(blob, song.fileId),
        tx.objectStore('songs').put(song),
        tx.done,
      ]);
      set({ songs: [...get().songs, song] });
      added.push(song);
    }
  } finally {
    set({ importing: null });
  }
  if (added.length) void navigator.storage?.persist?.();
  return added;
}

/** The album all these songs share, if there are at least two of them. */
export function commonAlbum(songs: Song[]): string | null {
  const album = songs[0]?.album;
  return album && songs.length > 1 && songs.every((s) => s.album === album) ? album : null;
}

const COVER_SCAN = 1;

/** Looks once more for covers that an earlier version of the app could not read. */
export async function rescanCovers() {
  const d = await db;
  if ((await d.get('kv', 'coverScan')) === COVER_SCAN) return;
  for (const { id, fileName } of get().songs.filter((s) => !s.cover)) {
    if (!findSong(id)) continue;
    const { cover, tint } = await readTags(await getAudio(id), fileName);
    if (cover) await patchSongs(new Set([id]), { cover, tint });
  }
  await d.put('kv', COVER_SCAN, 'coverScan');
}

// ---------- Folders ----------

const sameName = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();
export const folderNamed = (name: string) => get().folders.find((f) => sameName(f.name, name.trim()));

/** Returns the existing folder if one already has this name. */
export async function createFolder(name: string): Promise<Folder> {
  const existing = folderNamed(name);
  if (existing) return existing;
  const folder = { id: newId(), name: name.trim(), createdAt: Date.now() };
  set({ folders: [...get().folders, folder] });
  await (await db).put('folders', folder);
  return folder;
}

/** Renaming to a name that is already used joins the two folders. */
export async function renameFolder(id: string, name: string): Promise<Folder> {
  const target = folderNamed(name);
  if (target && target.id !== id) {
    const moved = get().songs.filter((s) => s.folderId === id).map((s) => s.id);
    await patchSongs(new Set(moved), { folderId: target.id });
    set({ folders: get().folders.filter((f) => f.id !== id) });
    await (await db).delete('folders', id);
    return target;
  }
  const folder = { ...get().folders.find((f) => f.id === id)!, name: name.trim() };
  set({ folders: get().folders.map((f) => (f.id === id ? folder : f)) });
  await (await db).put('folders', folder);
  return folder;
}

export async function deleteFolder(id: string) {
  await deleteSongs(get().songs.filter((s) => s.folderId === id));
  set({ folders: get().folders.filter((f) => f.id !== id) });
  await (await db).delete('folders', id);
}

// ---------- Songs ----------

export const moveSongs = (ids: string[], folderId: string | null) => patchSongs(new Set(ids), { folderId });

export async function copySong(id: string, folderId: string | null) {
  const copy: Song = { ...findSong(id)!, id: newId(), folderId, addedAt: Date.now(), fav: false };
  set({ songs: [...get().songs, copy] });
  await (await db).put('songs', copy);
}

/** Bytes the library takes up in the phone. Copies of a song share one audio file. */
export function librarySize(songs: Song[]): number {
  const audio = new Map(songs.map((s) => [s.fileId, s.size]));
  return [...audio.values()].reduce((a, b) => a + b, 0) + songs.reduce((sum, s) => sum + (s.cover?.size ?? 0), 0);
}

/** Empties the library. The original files outside Trax are not touched. */
export async function deleteEverything() {
  await deleteSongs(get().songs);
  set({ folders: [] });
  await (await db).clear('folders');
}

let onRemoved: (ids: string[]) => void = () => {};
/** The player registers here to stop when the song it plays is deleted. */
export const setRemovedHandler = (fn: typeof onRemoved) => (onRemoved = fn);

export async function deleteSongs(gone: Song[]) {
  if (!gone.length) return;
  const ids = new Set(gone.map((s) => s.id));
  const songs = get().songs.filter((s) => !ids.has(s.id));
  const stillUsed = new Set(songs.map((s) => s.fileId));
  set({ songs });
  onRemoved([...ids]);
  const tx = (await db).transaction(['songs', 'files'], 'readwrite');
  await Promise.all([
    ...gone.map((s) => tx.objectStore('songs').delete(s.id)),
    ...gone.filter((s) => !stillUsed.has(s.fileId)).map((s) => tx.objectStore('files').delete(s.fileId)),
    tx.done,
  ]);
}

export const toggleFavorite = (song: Song) => patchSongs(new Set([song.id]), { fav: !song.fav });
