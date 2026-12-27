import type { Provider } from '../types';
import { drive } from './drive';
import { dropbox } from './dropbox';

export interface RemoteFile {
  id: string;
  name: string;
  folder: string;
  size: number;
  modified: number;
}

export interface CloudApi {
  /** Every audio file in the account. */
  list(): Promise<RemoteFile[]>;
  download(id: string, signal?: AbortSignal): Promise<Response>;
  /** Returns the id of the new remote file. */
  upload(file: Blob, name: string): Promise<string>;
  /** Makes the file readable by anyone with the returned link. */
  shareLink(id: string): Promise<string>;
  openLink(url: string): Promise<{ blob: Blob; name: string }>;
}

export const clouds: Record<Provider, CloudApi> = { dropbox, drive };
export const providerName: Record<Provider, string> = { dropbox: 'Dropbox', drive: 'Google Drive' };

export function providerOfLink(link: string): Provider | null {
  let host: string;
  try {
    host = new URL(link).hostname;
  } catch {
    return null;
  }
  if (/(^|\.)dropbox\.com$/.test(host)) return 'dropbox';
  if (/^(drive|docs)\.google\.com$/.test(host)) return 'drive';
  return null;
}

/** Reads a response while reporting how much has arrived (0 to 1). */
export async function readWithProgress(
  res: Response,
  size: number,
  onProgress: (fraction: number) => void,
): Promise<Blob> {
  if (!res.body || !size) return res.blob();
  const reader = res.body.getReader();
  const parts: BlobPart[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    received += value.length;
    onProgress(Math.min(1, received / size));
  }
  return new Blob(parts);
}
