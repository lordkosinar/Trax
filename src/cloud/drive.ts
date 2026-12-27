import { isAudioName } from '../tags';
import { authFetch, CloudFailure } from './auth';
import type { CloudApi } from './index';

const API = 'https://www.googleapis.com/drive/v3/files';

interface DriveFile {
  id: string;
  name: string;
  size?: string;
  modifiedTime?: string;
  parents?: string[];
}

async function listAll(q: string, fields: string): Promise<DriveFile[]> {
  const all: DriveFile[] = [];
  let pageToken = '';
  do {
    const params = new URLSearchParams({ q, fields: `nextPageToken,files(${fields})`, pageSize: '1000' });
    if (pageToken) params.set('pageToken', pageToken);
    const res = await authFetch('drive', `${API}?${params}`);
    const page = (await res.json()) as { files: DriveFile[]; nextPageToken?: string };
    all.push(...page.files);
    pageToken = page.nextPageToken ?? '';
  } while (pageToken);
  return all;
}

export function driveIdFromLink(url: URL): string | null {
  return url.pathname.match(/\/file\/(?:u\/\d+\/)?d\/([\w-]+)/)?.[1] ?? url.searchParams.get('id');
}

export const drive: CloudApi = {
  async list() {
    const [files, folders] = await Promise.all([
      listAll("mimeType contains 'audio/' and trashed = false", 'id,name,size,modifiedTime,parents'),
      listAll("mimeType = 'application/vnd.google-apps.folder' and trashed = false", 'id,name'),
    ]);
    const names = new Map(folders.map((f) => [f.id, f.name]));
    return files.filter((f) => isAudioName(f.name)).map((f) => ({
      id: f.id,
      name: f.name,
      folder: names.get(f.parents?.[0] ?? '') ?? '',
      size: Number(f.size ?? 0),
      modified: Date.parse(f.modifiedTime ?? '') || 0,
    }));
  },

  download: (id, signal) => authFetch('drive', `${API}/${encodeURIComponent(id)}?alt=media`, { signal }),

  async upload(file, name) {
    const boundary = `trax-${crypto.randomUUID()}`;
    const body = new Blob([
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name })}\r\n`,
      `--${boundary}\r\nContent-Type: ${file.type || 'application/octet-stream'}\r\n\r\n`,
      file,
      `\r\n--${boundary}--`,
    ]);
    const res = await authFetch(
      'drive',
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
      { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body },
    );
    return ((await res.json()) as { id: string }).id;
  },

  async shareLink(id) {
    const file = `${API}/${encodeURIComponent(id)}`;
    await authFetch('drive', `${file}/permissions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'reader', type: 'anyone' }),
    });
    const res = await authFetch('drive', `${file}?fields=webViewLink`);
    return ((await res.json()) as { webViewLink: string }).webViewLink;
  },

  async openLink(url) {
    const id = driveIdFromLink(new URL(url));
    if (!id) throw new CloudFailure('link', 'drive');
    const file = `${API}/${encodeURIComponent(id)}`;
    const meta = await authFetch('drive', `${file}?fields=name`, {}, [403, 404]);
    if (!meta.ok) throw new CloudFailure('link', 'drive');
    const { name } = (await meta.json()) as { name: string };
    return { name, blob: await (await drive.download(id)).blob() };
  },
};
