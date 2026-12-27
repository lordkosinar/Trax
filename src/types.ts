export type RGB = [number, number, number];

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
}

export interface Folder {
  id: string;
  name: string;
  createdAt: number;
}

export type Repeat = 'off' | 'all' | 'one';
export type Sort = 'newest' | 'oldest';
