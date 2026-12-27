import { clouds, providerOfLink, readWithProgress } from './cloud';
import { CloudFailure } from './cloud/auth';
import { cacheGet, cachePut, db } from './db';
import { createStore } from './store';
import { isAudioName, readTags, stripExtension, withAudioType } from './tags';
import type { CloudItem, Folder, Origin, Provider, RGB, Song, Sort, TrackKey } from './types';

interface LibraryState {
  ready: boolean;
  songs: Song[];
  folders: Folder[];
  cloud: CloudItem[];
  sort: Sort;
  /** Running downloads: key of the cloud file and progress from 0 to 1. */
  downloads: Record<TrackKey, number>;
  importing: { done: number; total: number } | null;
}

export const library = createStore<LibraryState>({
  ready: false,
  songs: [],
  folders: [],
  cloud: [],
  sort: 'newest',
  downloads: {},
  importing: null,
});

const { get, set } = library;
const newId = () => crypto.randomUUID();
export const localKey = (songId: string): TrackKey => `local:${songId}`;
const songIdOf = (key: TrackKey) => (key.startsWith('local:') ? key.slice(6) : null);

export async function loadLibrary() {
  const d = await db;
  const [songs, folders, cloud, sort] = await Promise.all([
    d.getAll('songs'),
    d.getAll('folders'),
    d.getAll('cloud'),
    d.get('kv', 'sort') as Promise<Sort | undefined>,
  ]);
  set({ ready: true, songs, folders, cloud, sort: sort ?? 'newest' });
}

export async function setSort(sort: Sort) {
  set({ sort });
  await (await db).put('kv', sort, 'sort');
}

// ---------- One view over local songs and cloud files ----------

export interface Track {
  key: TrackKey;
  title: string;
  artist: string;
  album: string;
  duration: number;
  cover?: Blob;
  tint?: RGB;
  fav: boolean;
  origin: Origin | null;
  added: number;
  song?: Song;
  item?: CloudItem;
}

export const trackOfSong = (song: Song): Track => ({
  ...song,
  key: localKey(song.id),
  added: song.addedAt,
  song,
});

export const trackOfItem = (item: CloudItem): Track => ({
  key: item.key,
  title: item.title ?? stripExtension(item.name),
  artist: item.artist ?? '',
  album: item.album ?? '',
  duration: item.duration ?? 0,
  cover: item.cover,
  tint: item.tint,
  fav: item.fav,
  origin: item.provider,
  added: item.modified,
  item,
});

export function findTrack(key: TrackKey, s = get()): Track | undefined {
  const id = songIdOf(key);
  if (id) {
    const song = s.songs.find((x) => x.id === id);
    return song && trackOfSong(song);
  }
  const item = s.cloud.find((x) => x.key === key);
  return item && trackOfItem(item);
}

export function sortTracks(tracks: Track[], sort: Sort): Track[] {
  const direction = sort === 'newest' ? -1 : 1;
  return [...tracks].sort((a, b) => direction * (a.added - b.added) || a.title.localeCompare(b.title));
}

/**
 * What plays together with a track. A folder is a playlist; songs without a folder
 * play only among themselves. Where the track was tapped does not matter.
 */
export function queueFor(track: Track, s = get()): TrackKey[] {
  const peers = track.song
    ? s.songs.filter((x) => x.folderId === track.song!.folderId).map(trackOfSong)
    : s.cloud
        .filter((x) => x.provider === track.item!.provider && x.folder === track.item!.folder)
        .map(trackOfItem);
  return sortTracks(peers, s.sort).map((x) => x.key);
}

/** The offline copy of a cloud file, if there is one. */
export const downloadedCopy = (key: TrackKey, s = get()) => s.songs.find((x) => x.cloudKey === key);

export async function getAudio(key: TrackKey): Promise<Blob> {
  const track = findTrack(key);
  if (!track) throw new Error(`Unknown track ${key}`);
  const song = track.song ?? downloadedCopy(key);
  if (song) {
    const blob = await (await db).get('files', song.fileId);
    if (!blob) throw new Error(`Missing audio ${song.fileId}`);
    return blob;
  }
  const cached = await cacheGet(key);
  if (cached) return cached;
  const item = track.item!;
  const blob = await fetchItem(item);
  await cachePut(key, blob).catch(() => {}); // no space for the cache: just play it
  void learnTags(item, blob);
  return blob;
}

async function fetchItem(item: CloudItem, signal?: AbortSignal, onProgress = (_: number) => {}) {
  if (!navigator.onLine) throw new CloudFailure('offline', item.provider);
  const res = await clouds[item.provider].download(item.remoteId, signal);
  try {
    return withAudioType(await readWithProgress(res, item.size, onProgress), item.name);
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new CloudFailure(navigator.onLine ? 'network' : 'offline', item.provider);
  }
}

/** The cloud lists only know file names; the real title comes with the first play. */
async function learnTags(item: CloudItem, blob: Blob) {
  if (item.title === undefined) await patchItem(item.key, await readTags(blob, item.name));
}

async function patchItem(key: TrackKey, patch: Partial<CloudItem>) {
  const cloud = get().cloud.map((x) => (x.key === key ? { ...x, ...patch } : x));
  set({ cloud });
  const item = cloud.find((x) => x.key === key);
  if (item) await (await db).put('cloud', item);
}

async function patchSong(id: string, patch: Partial<Song>) {
  const songs = get().songs.map((x) => (x.id === id ? { ...x, ...patch } : x));
  set({ songs });
  const song = songs.find((x) => x.id === id);
  if (song) await (await db).put('songs', song);
}

// ---------- Adding ----------

async function addSong(
  blob: Blob,
  fileName: string,
  extra: Pick<Song, 'folderId' | 'origin' | 'cloudKey' | 'remote'>,
): Promise<Song> {
  const audio = withAudioType(blob, fileName);
  const song: Song = {
    ...(await readTags(audio, fileName)),
    id: newId(),
    fileId: newId(),
    fileName,
    size: audio.size,
    // Songs added in one go keep their order even within the same millisecond.
    addedAt: Math.max(Date.now(), ...get().songs.map((s) => s.addedAt + 1)),
    fav: false,
    ...extra,
  };
  const tx = (await db).transaction(['songs', 'files'], 'readwrite');
  await Promise.all([
    tx.objectStore('files').put(audio, song.fileId),
    tx.objectStore('songs').put(song),
    tx.done,
  ]);
  set({ songs: [...get().songs, song] });
  return song;
}

/** Returns how many songs were added. Files from a folder picker land in folders of the same name. */
export async function importFiles(
  files: File[],
  options: { folderId: string | null; origin: Origin | null },
): Promise<number> {
  const audio = files
    .filter((f) => isAudioName(f.name) || f.type.startsWith('audio/'))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  let done = 0;
  try {
    for (const file of audio) {
      set({ importing: { done: done + 1, total: audio.length } });
      const parent = file.webkitRelativePath.split('/').at(-2);
      const folderId = parent ? (await createFolder(parent)).id : options.folderId;
      await addSong(file, file.name, { folderId, origin: options.origin, cloudKey: null, remote: null });
      done++;
    }
  } finally {
    set({ importing: null });
  }
  if (done) void navigator.storage?.persist?.();
  return done;
}

export async function importLink(link: string): Promise<Song> {
  const provider = providerOfLink(link);
  if (!provider) throw new CloudFailure('link');
  const { blob, name } = await clouds[provider].openLink(link);
  if (!isAudioName(name)) throw new CloudFailure('link', provider);
  return addSong(blob, name, { folderId: null, origin: provider, cloudKey: null, remote: null });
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

/** Renaming to a name that is already used joins the two folders. Returns the resulting folder. */
export async function renameFolder(id: string, name: string): Promise<Folder> {
  const target = folderNamed(name);
  if (target && target.id !== id) {
    const moved = get().songs.filter((s) => s.folderId === id).map((s) => ({ ...s, folderId: target.id }));
    const tx = (await db).transaction(['songs', 'folders'], 'readwrite');
    await Promise.all([
      ...moved.map((s) => tx.objectStore('songs').put(s)),
      tx.objectStore('folders').delete(id),
      tx.done,
    ]);
    set({
      songs: get().songs.map((s) => (s.folderId === id ? { ...s, folderId: target.id } : s)),
      folders: get().folders.filter((f) => f.id !== id),
    });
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

export const moveSong = (id: string, folderId: string | null) => patchSong(id, { folderId });

/** The copy is independent: removing the cloud download later does not touch it. */
export async function copySong(id: string, folderId: string | null) {
  const original = get().songs.find((s) => s.id === id)!;
  const copy: Song = { ...original, id: newId(), folderId, addedAt: Date.now(), fav: false, cloudKey: null };
  set({ songs: [...get().songs, copy] });
  await (await db).put('songs', copy);
}

let onRemoved: (keys: TrackKey[]) => void = () => {};
/** The player registers here to stop when the song it plays is deleted. */
export const setRemovedHandler = (fn: typeof onRemoved) => (onRemoved = fn);

export async function deleteSongs(gone: Song[]) {
  if (!gone.length) return;
  const ids = new Set(gone.map((s) => s.id));
  const songs = get().songs.filter((s) => !ids.has(s.id));
  const stillUsed = new Set(songs.map((s) => s.fileId));
  set({ songs });
  onRemoved(gone.map((s) => localKey(s.id)));
  const tx = (await db).transaction(['songs', 'files'], 'readwrite');
  await Promise.all([
    ...gone.map((s) => tx.objectStore('songs').delete(s.id)),
    ...gone.filter((s) => !stillUsed.has(s.fileId)).map((s) => tx.objectStore('files').delete(s.fileId)),
    tx.done,
  ]);
}

export async function toggleFavorite(key: TrackKey) {
  const track = findTrack(key);
  if (track?.song) await patchSong(track.song.id, { fav: !track.fav });
  else if (track) await patchItem(key, { fav: !track.fav });
}

// ---------- Cloud ----------

export async function refreshCloud(provider: Provider) {
  const files = await clouds[provider].list();
  const known = new Map(get().cloud.map((x) => [x.key, x]));
  const items = files.map((f): CloudItem => {
    const key = `${provider}:${f.id}`;
    const old = known.get(key);
    // A changed file gets its tags read again.
    const base = old && old.modified === f.modified ? old : { fav: old?.fav ?? false };
    return { ...base, key, provider, remoteId: f.id, name: f.name, folder: f.folder, size: f.size, modified: f.modified };
  });
  await replaceCloud(provider, items);
}

export async function replaceCloud(provider: Provider, items: CloudItem[]) {
  const old = get().cloud.filter((x) => x.provider === provider);
  const keep = new Set(items.map((x) => x.key));
  const gone = old.filter((x) => !keep.has(x.key));
  const changed = items.filter((x) => old.find((o) => o.key === x.key)?.modified !== x.modified);
  set({ cloud: [...get().cloud.filter((x) => x.provider !== provider), ...items] });
  const tx = (await db).transaction(['cloud', 'cache'], 'readwrite');
  await Promise.all([
    ...items.map((x) => tx.objectStore('cloud').put(x)),
    ...gone.map((x) => tx.objectStore('cloud').delete(x.key)),
    ...[...gone, ...changed].map((x) => tx.objectStore('cache').delete(x.key)),
    tx.done,
  ]);
}

const aborts = new Map<TrackKey, AbortController>();

function setProgress(key: TrackKey, value: number | null) {
  const { [key]: _, ...rest } = get().downloads;
  set({ downloads: value === null ? rest : { ...rest, [key]: value } });
}

/** Saves a cloud file to the phone as a local song that remembers where it came from. */
export async function download(key: TrackKey, folderId: string | null = null) {
  const item = get().cloud.find((x) => x.key === key);
  if (!item || downloadedCopy(key) || aborts.has(key)) return;
  const abort = new AbortController();
  aborts.set(key, abort);
  setProgress(key, 0);
  try {
    const cached = await cacheGet(key);
    let shown = 0;
    const blob =
      cached ??
      (await fetchItem(item, abort.signal, (p) => {
        if (p - shown >= 0.03) setProgress(key, (shown = p));
      }));
    if (abort.signal.aborted) return;
    const song = await addSong(blob, item.name, {
      folderId,
      origin: item.provider,
      cloudKey: key,
      remote: { provider: item.provider, id: item.remoteId },
    });
    const { title, artist, album, duration, cover, tint } = song;
    await patchItem(key, { title, artist, album, duration, cover, tint });
    await (await db).delete('cache', key);
    void navigator.storage?.persist?.();
  } catch (error) {
    if (!abort.signal.aborted) throw error;
  } finally {
    aborts.delete(key);
    setProgress(key, null);
  }
}

export const cancelDownload = (key: TrackKey) => aborts.get(key)?.abort();

export async function removeDownload(key: TrackKey) {
  const copy = downloadedCopy(key);
  if (copy) await deleteSongs([copy]);
}

export async function downloadCloudFolder(provider: Provider, name: string) {
  const items = get().cloud.filter((x) => x.provider === provider && x.folder === name);
  const folder = await createFolder(name);
  for (const item of items) await download(item.key, folder.id);
}

export const deleteAllDownloads = () => deleteSongs(get().songs.filter((s) => s.cloudKey));

export async function clearCache() {
  await (await db).clear('cache');
}

/** Returns a public link, uploading the song to `provider` first if it is not online yet. */
export async function createLink(track: Track, provider: Provider): Promise<string> {
  const api = clouds[provider];
  if (track.item) return api.shareLink(track.item.remoteId);
  const song = track.song!;
  let remoteId = song.remote?.provider === provider ? song.remote.id : null;
  if (!remoteId) {
    remoteId = await api.upload(await getAudio(track.key), song.fileName);
    await patchSong(song.id, { remote: { provider, id: remoteId } });
  }
  return api.shareLink(remoteId);
}
