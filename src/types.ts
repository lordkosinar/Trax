export type Provider = 'dropbox' | 'drive';
export type Origin = Provider | 'icloud';
export type RGB = [number, number, number];

/** `local:<song id>`, `dropbox:<file id>` or `drive:<file id>`. */
export type TrackKey = string;

export interface Tags {
  title: string;
  artist: string;
  album: string;
  duration: number;
  cover?: Blob;
  tint?: RGB;
}

export interface Song extends Tags {
  id: string;
  /** Key of the audio in the `files` store. Copies of a song share it. */
  fileId: string;
  /** null = not in any folder. */
  folderId: string | null;
  fileName: string;
  size: number;
  addedAt: number;
  fav: boolean;
  origin: Origin | null;
  /** Set only on the copy made by downloading a cloud file: that file's key. */
  cloudKey: TrackKey | null;
  /** Where this audio already exists online, so sharing needs no new upload. */
  remote: { provider: Provider; id: string } | null;
}

export interface Folder {
  id: string;
  name: string;
  createdAt: number;
}

export interface CloudItem extends Partial<Tags> {
  key: TrackKey;
  provider: Provider;
  remoteId: string;
  name: string;
  /** Name of the folder the file sits in; '' = top level. */
  folder: string;
  size: number;
  modified: number;
  fav: boolean;
}

export type Repeat = 'off' | 'all' | 'one';
export type Sort = 'newest' | 'oldest';
