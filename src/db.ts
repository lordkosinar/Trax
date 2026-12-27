import { openDB, type DBSchema } from 'idb';
import type { Folder, Song } from './types';

interface TraxDB extends DBSchema {
  songs: { key: string; value: Song };
  folders: { key: string; value: Folder };
  files: { key: string; value: Blob };
  kv: { key: string; value: unknown };
}

export const db = openDB<TraxDB>('trax', 2, {
  upgrade(d, oldVersion) {
    if (oldVersion < 1) {
      d.createObjectStore('songs', { keyPath: 'id' });
      d.createObjectStore('folders', { keyPath: 'id' });
      d.createObjectStore('files');
      d.createObjectStore('kv');
    } else if (oldVersion < 2) {
      // Version 1 could also connect to Dropbox and Google Drive.
      const old = d as unknown as IDBDatabase;
      old.deleteObjectStore('cloud');
      old.deleteObjectStore('cache');
      for (const key of ['session', 'client']) {
        localStorage.removeItem(`trax.${key}.dropbox`);
        localStorage.removeItem(`trax.${key}.drive`);
      }
    }
  },
});
