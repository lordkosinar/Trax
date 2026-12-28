import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Folder, Song } from './types';

interface TraxDB extends DBSchema {
  songs: { key: string; value: Song };
  folders: { key: string; value: Folder };
  files: { key: string; value: Blob };
  kv: { key: string; value: unknown };
}

let connection: Promise<IDBPDatabase<TraxDB>> | null = null;

const connect = () => openDB<TraxDB>('trax', 2, {
  terminated: () => (connection = null),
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

/** Errors of a connection that iOS has cut, usually while the app was in the background. */
const LOST = ['InvalidStateError', 'UnknownError', 'AbortError'];

/** Does something with the storage. If the connection is lost, connects again and tries once more. */
export async function db<T>(work: (d: IDBPDatabase<TraxDB>) => Promise<T>): Promise<T> {
  const attempt = async () => work(await (connection ??= connect()));
  try {
    return await attempt();
  } catch (error) {
    if (!(error instanceof DOMException && LOST.includes(error.name))) throw error;
    connection = null;
    await new Promise((resolve) => setTimeout(resolve, 200));
    return attempt();
  }
}
