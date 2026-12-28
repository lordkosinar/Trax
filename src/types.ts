export type RGB = [number, number, number];

export interface Tags {
  title: string;
  artist: string;
  album: string;
  duration: number;
  disc?: number;
  track?: number;
  cover?: Blob;
  tint?: RGB;
}

export interface Song extends Tags {
  id: string;
  /** Key of the audio in the `files` store. Copies of a song share it. */
  fileId: string;
  /** null = not in any folder. */
  folderId: string | null;
  /** Place in an album added as a whole. Songs put into a folder by hand have none. */
  position?: number;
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
