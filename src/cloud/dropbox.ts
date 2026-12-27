import { isAudioName } from '../tags';
import { authFetch, CloudFailure } from './auth';
import type { CloudApi, RemoteFile } from './index';

const API = 'https://api.dropboxapi.com/2/';
const CONTENT = 'https://content.dropboxapi.com/2/';

const rpc = (path: string, body: unknown, accept?: number[]) =>
  authFetch(
    'dropbox',
    API + path,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
    accept,
  );

/** HTTP headers must be ASCII, so accented file names are escaped. */
export const headerJson = (value: unknown) =>
  JSON.stringify(value).replace(/[\u007f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

interface Entry {
  '.tag': string;
  id: string;
  name: string;
  path_display: string;
  size: number;
  client_modified: string;
}

export const dropbox: CloudApi = {
  async list() {
    const files: RemoteFile[] = [];
    let res = await rpc('files/list_folder', { path: '', recursive: true, limit: 2000 });
    for (;;) {
      const page = (await res.json()) as { entries: Entry[]; cursor: string; has_more: boolean };
      for (const e of page.entries) {
        if (e['.tag'] !== 'file' || !isAudioName(e.name)) continue;
        files.push({
          id: e.id,
          name: e.name,
          folder: e.path_display.split('/').at(-2) ?? '',
          size: e.size,
          modified: Date.parse(e.client_modified),
        });
      }
      if (!page.has_more) return files;
      res = await rpc('files/list_folder/continue', { cursor: page.cursor });
    }
  },

  download: (id, signal) =>
    authFetch('dropbox', `${CONTENT}files/download`, {
      method: 'POST',
      headers: { 'Dropbox-API-Arg': headerJson({ path: id }) },
      signal,
    }),

  async upload(file, name) {
    const res = await authFetch('dropbox', `${CONTENT}files/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'Dropbox-API-Arg': headerJson({ path: `/Trax/${name}`, mode: 'add', autorename: true }),
      },
      body: file,
    });
    return ((await res.json()) as { id: string }).id;
  },

  async shareLink(id) {
    const res = await rpc('sharing/create_shared_link_with_settings', { path: id }, [409]);
    if (res.ok) return ((await res.json()) as { url: string }).url;
    // 409 = most often the file already has a link
    const existing = await rpc('sharing/list_shared_links', { path: id, direct_only: true });
    const { links } = (await existing.json()) as { links: { url: string }[] };
    if (!links[0]) throw new CloudFailure('network', 'dropbox', 'no link');
    return links[0].url;
  },

  async openLink(url) {
    const res = await authFetch(
      'dropbox',
      `${CONTENT}sharing/get_shared_link_file`,
      { method: 'POST', headers: { 'Dropbox-API-Arg': headerJson({ url }) } },
      [409],
    );
    if (!res.ok) throw new CloudFailure('link', 'dropbox');
    const meta = JSON.parse(res.headers.get('Dropbox-API-Result') ?? '{}') as { name?: string };
    return { blob: await res.blob(), name: meta.name ?? decodeURIComponent(new URL(url).pathname.split('/').pop() ?? '') };
  },
};
