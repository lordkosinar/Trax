import { createStore } from '../store';
import type { Provider } from '../types';

export type CloudError = 'offline' | 'network' | 'auth' | 'link';
export class CloudFailure extends Error {
  constructor(
    readonly kind: CloudError,
    readonly provider?: Provider,
    detail = '',
  ) {
    super(`${kind} ${provider ?? ''} ${detail}`);
  }
}

interface Session {
  accessToken: string;
  expiresAt: number;
  refreshToken?: string;
}

export type CloudStatus = 'off' | 'on' | 'expired';

const DROPBOX_SCOPES =
  'files.metadata.read files.content.read files.content.write sharing.read sharing.write';
// Full Drive access, because "create a link" must also work for files Trax did not upload itself.
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive';

const load = <T>(key: string): T | null => JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
const store = (key: string, value: unknown) =>
  value == null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value));

const sessionKey = (p: Provider) => `trax.session.${p}`;
const clientKey = (p: Provider) => `trax.client.${p}`;

/** Public identifiers of the app, not secrets. A key pasted in Settings wins over the built-in one. */
const builtInClient: Record<Provider, string> = {
  dropbox: import.meta.env.VITE_DROPBOX_APP_KEY ?? '',
  drive: import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '',
};
export const getClientId = (p: Provider) => load<string>(clientKey(p)) ?? builtInClient[p];
export const setClientId = (p: Provider, id: string) => store(clientKey(p), id.trim() || null);

function initialStatus(p: Provider): CloudStatus {
  const session = load<Session>(sessionKey(p));
  if (!session) return 'off';
  return session.refreshToken || session.expiresAt > Date.now() ? 'on' : 'expired';
}

export const cloudStatus = createStore<Record<Provider, CloudStatus>>({ dropbox: 'off', drive: 'off' });

export const redirectUri = () =>
  location.origin + location.pathname.replace(/index\.html$/, '');

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const randomString = () => base64url(crypto.getRandomValues(new Uint8Array(48)));

/** Leaves the app for the provider's sign-in page, which then returns to `redirectUri()`. */
export async function connect(provider: Provider) {
  const state = randomString();
  const client_id = getClientId(provider);
  const redirect_uri = redirectUri();
  let url: string;
  if (provider === 'dropbox') {
    const verifier = randomString();
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    store('trax.pending', { provider, state, verifier });
    url = `https://www.dropbox.com/oauth2/authorize?${new URLSearchParams({
      client_id,
      redirect_uri,
      state,
      response_type: 'code',
      code_challenge: base64url(new Uint8Array(digest)),
      code_challenge_method: 'S256',
      token_access_type: 'offline',
      scope: DROPBOX_SCOPES,
    })}`;
  } else {
    store('trax.pending', { provider, state });
    url = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
      client_id,
      redirect_uri,
      state,
      response_type: 'token',
      scope: DRIVE_SCOPE,
    })}`;
  }
  location.assign(url);
}

export function disconnect(provider: Provider) {
  store(sessionKey(provider), null);
  cloudStatus.set({ [provider]: 'off' });
}

/** Call once at start. Finishes a sign-in if the app was opened by the provider's redirect. */
export async function finishSignIn(): Promise<{ provider?: Provider; failed: boolean }> {
  cloudStatus.set({ dropbox: initialStatus('dropbox'), drive: initialStatus('drive') });
  const params = new URLSearchParams(location.search.slice(1) || location.hash.slice(1));
  const state = params.get('state');
  if (!state) return { failed: false };
  history.replaceState(null, '', redirectUri());
  const pending = load<{ provider: Provider; state: string; verifier?: string }>('trax.pending');
  store('trax.pending', null);
  if (!pending || pending.state !== state || params.has('error')) return { failed: true };
  const { provider } = pending;
  try {
    if (provider === 'dropbox') {
      await dropboxToken({
        grant_type: 'authorization_code',
        code: params.get('code') ?? '',
        redirect_uri: redirectUri(),
        code_verifier: pending.verifier ?? '',
      });
    } else {
      const accessToken = params.get('access_token');
      if (!accessToken) return { failed: true };
      saveSession('drive', {
        accessToken,
        expiresAt: Date.now() + Number(params.get('expires_in') ?? 3600) * 1000,
      });
    }
    return { provider, failed: false };
  } catch {
    return { failed: true };
  }
}

function saveSession(provider: Provider, session: Session) {
  store(sessionKey(provider), session);
  cloudStatus.set({ [provider]: 'on' });
}

async function dropboxToken(body: Record<string, string>): Promise<string> {
  const res = await request('https://api.dropboxapi.com/oauth2/token', {
    method: 'POST',
    body: new URLSearchParams({ ...body, client_id: getClientId('dropbox') }),
  });
  if (res.status === 400 || res.status === 401) throw expire('dropbox');
  if (!res.ok) throw new CloudFailure('network', 'dropbox', String(res.status));
  const data = (await res.json()) as { access_token: string; expires_in: number; refresh_token?: string };
  saveSession('dropbox', {
    accessToken: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
    refreshToken: data.refresh_token ?? load<Session>(sessionKey('dropbox'))?.refreshToken,
  });
  return data.access_token;
}

function expire(provider: Provider) {
  if (cloudStatus.get()[provider] === 'on') cloudStatus.set({ [provider]: 'expired' });
  return new CloudFailure('auth', provider);
}

async function request(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new CloudFailure(navigator.onLine ? 'network' : 'offline');
  }
}

let refreshing: Promise<string> | null = null;

async function accessToken(provider: Provider): Promise<string> {
  const session = load<Session>(sessionKey(provider));
  if (!session) throw new CloudFailure('auth', provider);
  if (session.expiresAt - 60_000 > Date.now()) return session.accessToken;
  // Google gives web apps no refresh token, so an expired Drive sign-in needs the person.
  if (!session.refreshToken) throw expire(provider);
  refreshing ??= dropboxToken({ grant_type: 'refresh_token', refresh_token: session.refreshToken }).finally(
    () => (refreshing = null),
  );
  return refreshing;
}

/** fetch() with the provider's sign-in added. `accept` lists error codes the caller handles. */
export async function authFetch(
  provider: Provider,
  url: string,
  init: RequestInit = {},
  accept: number[] = [],
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${await accessToken(provider)}`);
  const res = await request(url, { ...init, headers });
  if (res.status === 401) throw expire(provider);
  if (!res.ok && !accept.includes(res.status)) {
    throw new CloudFailure('network', provider, `${res.status} ${await res.text().catch(() => '')}`);
  }
  return res;
}
