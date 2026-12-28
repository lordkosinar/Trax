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
  const [songs, folders, sort] = await db((d) =>
    Promise.all([d.getAll('songs'), d.getAll('folders'), d.get('kv', 'sort') as Promise<Sort | undefined>]),
  );
  set({ ready: true, songs, folders, sort: sort ?? 'newest' });
  // Songs whose folder is gone would not be seen anywhere.
  const lost = songs.filter((s) => s.folderId && !folders.some((f) => f.id === s.folderId));
  if (lost.length) await moveSongs(lost.map((s) => s.id), null);
}

export async function setSort(sort: Sort) {
  set({ sort });
  await db((d) => d.put('kv', sort, 'sort'));
}

export const findSong = (id: string) => get().songs.find((s) => s.id === id);

export function sortSongs(songs: Song[], sort: Sort): Song[] {
  const direction = sort === 'newest' ? -1 : 1;
  return [...songs].sort((a, b) => direction * (a.addedAt - b.addedAt) || a.title.localeCompare(b.title));
}

/** An album added as a whole keeps its own order. Songs put in by hand follow it, sorted by the switch. */
export function sortFolderSongs(songs: Song[], sort: Sort): Song[] {
  const album = songs.filter((s) => s.position !== undefined).sort((a, b) => a.position! - b.position!);
  return [...album, ...sortSongs(songs.filter((s) => s.position === undefined), sort)];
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
  (song.folderId ? sortFolderSongs : sortSongs)(s.songs.filter((x) => x.folderId === song.folderId), s.sort).map((x) => x.id);

export async function getAudio(id: string): Promise<Blob> {
  const song = findSong(id);
  const blob = song && (await db((d) => d.get('files', song.fileId)));
  if (!blob) throw new Error(`Missing audio of ${id}`);
  return blob;
}

const saveSongs = (songs: Song[]) =>
  db(async (d) => {
    const tx = d.transaction('songs', 'readwrite');
    await Promise.all([...songs.map((s) => tx.store.put(s)), tx.done]);
  });

async function patchSongs(ids: Set<string>, patch: Partial<Song>) {
  const songs = get().songs.map((s) => (ids.has(s.id) ? { ...s, ...patch } : s));
  set({ songs });
  await saveSongs(songs.filter((s) => ids.has(s.id)));
}

// ---------- Adding ----------

const COVER_NAME = /(cover|folder|front|album|artwork)[^/]*$/i;

/** Albums often carry their cover as a picture next to the songs instead of inside them. */
export function pickCoverFile<T extends { name: string }>(images: T[]): T | undefined {
  return images.find((f) => COVER_NAME.test(f.name)) ?? (images.length === 1 ? images[0] : undefined);
}

const DISC = /^(?:cd|dis[ck]|disk)[\s._-]*(\d+)$/i;

/** Where a file picked with its folder belongs. "Album/CD2/song.mp3" is the second disc of "Album". */
export function albumOf(path: string): { name: string; disc?: number; directory: string } | null {
  const directories = path.split('/').slice(0, -1);
  if (!directories.length) return null;
  const directory = directories.join('/');
  const last = directories.at(-1)!;
  const disc = DISC.exec(last.trim());
  if (!disc) return { name: last, directory };
  // Without a folder above, the name has to come from the tags.
  return { name: directories.at(-2) ?? '', disc: Number(disc[1]), directory };
}

type Placed = Pick<Song, 'disc' | 'track' | 'fileName'>;

/** Order of an album: by track numbers if all songs have one of their own, otherwise by file names. */
export function albumOrder<T extends Placed>(songs: T[]): T[] {
  const disc = (s: T) => s.disc ?? 1;
  const numbered = songs.every((s) => s.track) && new Set(songs.map((s) => `${disc(s)}/${s.track}`)).size === songs.length;
  return [...songs].sort(
    (a, b) =>
      disc(a) - disc(b) ||
      (numbered ? a.track! - b.track! : 0) ||
      a.fileName.localeCompare(b.fileName, undefined, { numeric: true }),
  );
}

/** Gives songs of an album their places, after those that already have one. */
async function placeInAlbum(folderId: string, ids: string[]) {
  const wanted = new Set(ids);
  const inFolder = get().songs.filter((s) => s.folderId === folderId);
  const first = inFolder.reduce((n, s) => (wanted.has(s.id) ? n : Math.max(n, (s.position ?? -1) + 1)), 0);
  const places = new Map(albumOrder(inFolder.filter((s) => wanted.has(s.id))).map((s, i) => [s.id, first + i]));
  const songs = get().songs.map((s) => (places.has(s.id) ? { ...s, position: places.get(s.id) } : s));
  set({ songs });
  await saveSongs(songs.filter((s) => places.has(s.id)));
}

export interface ImportResult {
  added: Song[];
  /** Files that were already in the same place in the library. */
  known: number;
  failed: number;
}

let lastImport: Promise<unknown> = Promise.resolve();

/** Files picked as a whole folder land in a folder of the same name. Imports run one by one. */
export function importFiles(files: File[], folderId: string | null): Promise<ImportResult> {
  const result = lastImport.then(() => runImport(files, folderId));
  lastImport = result.catch(() => {});
  return result;
}

async function runImport(files: File[], folderId: string | null): Promise<ImportResult> {
  // macOS leaves a hidden "._song.mp3" next to songs on some disks.
  const visible = files.filter((f) => !f.name.startsWith('.'));
  const audio = visible
    .filter((f) => isAudioName(f.name) || f.type.startsWith('audio/'))
    // Added from last to first, so that "newest first" shows them in their own order.
    .sort((a, b) => b.name.localeCompare(a.name, undefined, { numeric: true }));
  const images = visible.filter((f) => /\.(jpe?g|png|webp)$/i.test(f.name));
  const covers = new Map<string, ReturnType<typeof prepareCover>>();
  /** The picture lies next to the songs, or one folder above the discs of an album. */
  const coverFor = (directory: string): ReturnType<typeof prepareCover> => {
    if (!covers.has(directory)) {
      const image = pickCoverFile(images.filter((f) => albumOf(f.webkitRelativePath)?.directory === directory));
      const above = DISC.test(directory.split('/').at(-1)!) ? directory.split('/').slice(0, -1).join('/') : '';
      covers.set(directory, image ? prepareCover(image) : above ? coverFor(above) : Promise.resolve({}));
    }
    return covers.get(directory)!;
  };

  const place = (s: Pick<Song, 'folderId' | 'fileName' | 'size'>) => `${s.folderId}/${s.size}/${s.fileName}`;
  const before = new Set(get().songs.map(place));
  const result: ImportResult = { added: [], known: 0, failed: 0 };
  const albums = new Map<string, string[]>();
  try {
    for (const [i, file] of audio.entries()) {
      set({ importing: { done: i + 1, total: audio.length } });
      try {
        const blob = withAudioType(file, file.name);
        const tags = await readTags(blob, file.name);
        const album = albumOf(file.webkitRelativePath);
        const name = album && (album.name || tags.album || album.directory);
        // The chosen folder may have been deleted in the meantime.
        const chosen = get().folders.some((f) => f.id === folderId) ? folderId : null;
        const target = name ? folderNamed(name)?.id : chosen;
        if (target !== undefined && before.has(place({ folderId: target, fileName: file.name, size: blob.size }))) {
          result.known++;
          continue;
        }
        const song: Song = {
          ...tags,
          ...(tags.cover || !album ? {} : await coverFor(album.directory)),
          disc: album?.disc ?? tags.disc,
          id: newId(),
          fileId: newId(),
          folderId: name ? (await createFolder(name)).id : chosen,
          fileName: file.name,
          size: blob.size,
          // Songs added in one go keep their order even within the same millisecond.
          addedAt: get().songs.reduce((latest, s) => Math.max(latest, s.addedAt + 1), Date.now()),
          fav: false,
        };
        await db(async (d) => {
          const tx = d.transaction(['songs', 'files'], 'readwrite');
          await Promise.all([
            tx.objectStore('files').put(blob, song.fileId),
            tx.objectStore('songs').put(song),
            tx.done,
          ]);
        });
        set({ songs: [...get().songs, song] });
        result.added.push(song);
        if (name) albums.set(song.folderId!, [...(albums.get(song.folderId!) ?? []), song.id]);
      } catch (error) {
        // Without space the rest would fail too. Otherwise one bad file must not stop the others.
        if (error instanceof DOMException && error.name === 'QuotaExceededError') throw error;
        console.warn('Could not add', file.name, error);
        result.failed++;
      }
    }
  } finally {
    for (const [album, ids] of albums) await placeInAlbum(album, ids);
    set({ importing: null });
  }
  if (result.added.length) void navigator.storage?.persist?.();
  return result;
}

/** The album all these songs share, if there are at least two of them. */
export function commonAlbum(songs: Song[]): string | null {
  const album = songs[0]?.album;
  return album && songs.length > 1 && songs.every((s) => s.album === album) ? album : null;
}

/** Puts loose songs into a folder as an album. */
export async function groupAsAlbum(name: string, ids: string[]): Promise<Folder> {
  const folder = await createFolder(name);
  await moveSongs(ids, folder.id);
  await placeInAlbum(folder.id, ids);
  return folder;
}

const SCAN = 2;

/** Adds what an earlier version of the app did not read: covers (1) and the order of albums (2). */
export async function rescan() {
  const done = ((await db((d) => d.get('kv', 'coverScan'))) as number | undefined) ?? 0;
  if (done >= SCAN) return;
  const albums = get().folders.filter((f) => {
    const songs = get().songs.filter((s) => s.folderId === f.id);
    return commonAlbum(songs) && songs.every((s) => s.position === undefined);
  });
  const ordered = new Set(albums.map((f) => f.id));
  for (const { id, fileName, cover, folderId } of get().songs) {
    if (!((done < 1 && !cover) || (folderId && ordered.has(folderId))) || !findSong(id)) continue;
    try {
      const tags = await readTags(await getAudio(id), fileName);
      const found = !cover && tags.cover ? { cover: tags.cover, tint: tags.tint } : {};
      await patchSongs(new Set([id]), { ...found, disc: tags.disc, track: tags.track });
    } catch (error) {
      console.warn('Could not read again', fileName, error);
    }
  }
  for (const id of ordered) await placeInAlbum(id, get().songs.filter((s) => s.folderId === id).map((s) => s.id));
  await db((d) => d.put('kv', SCAN, 'coverScan'));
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
  await db((d) => d.put('folders', folder));
  return folder;
}

/** Renaming to a name that is already used joins the two folders. */
export async function renameFolder(id: string, name: string): Promise<Folder> {
  const target = folderNamed(name);
  if (target && target.id !== id) {
    const moved = get().songs.filter((s) => s.folderId === id).map((s) => s.id);
    await moveSongs(moved, target.id);
    set({ folders: get().folders.filter((f) => f.id !== id) });
    await db((d) => d.delete('folders', id));
    return target;
  }
  const folder = { ...get().folders.find((f) => f.id === id)!, name: name.trim() };
  set({ folders: get().folders.map((f) => (f.id === id ? folder : f)) });
  await db((d) => d.put('folders', folder));
  return folder;
}

export async function deleteFolder(id: string) {
  await deleteSongs(get().songs.filter((s) => s.folderId === id));
  set({ folders: get().folders.filter((f) => f.id !== id) });
  await db((d) => d.delete('folders', id));
}

// ---------- Songs ----------

export const moveSongs = (ids: string[], folderId: string | null) => patchSongs(new Set(ids), { folderId, position: undefined });

export async function copySong(id: string, folderId: string | null) {
  const copy: Song = { ...findSong(id)!, id: newId(), folderId, position: undefined, addedAt: Date.now(), fav: false };
  set({ songs: [...get().songs, copy] });
  await db((d) => d.put('songs', copy));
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
  await db((d) => d.clear('folders'));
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
  await db(async (d) => {
    const tx = d.transaction(['songs', 'files'], 'readwrite');
    await Promise.all([
      ...gone.map((s) => tx.objectStore('songs').delete(s.id)),
      ...gone.filter((s) => !stillUsed.has(s.fileId)).map((s) => tx.objectStore('files').delete(s.fileId)),
      tx.done,
    ]);
  });
}

export const toggleFavorite = (song: Song) => patchSongs(new Set([song.id]), { fav: !song.fav });
