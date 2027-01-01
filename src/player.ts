import { db } from './db';
import { findSong, getAudio, library, queueFor, setRemovedHandler } from './library';
import { createStore } from './store';
import type { Repeat } from './types';

interface PlayerState {
  current: string | null;
  /** Fixed when play is tapped; moving songs around later does not change it. */
  queue: string[];
  playing: boolean;
  loading: boolean;
  repeat: Repeat;
}

export const player = createStore<PlayerState>({
  current: null,
  queue: [],
  playing: false,
  loading: false,
  repeat: 'off',
});
/** Separate, because it changes several times a second. */
export const clock = createStore({ position: 0, duration: 0 });

const { get, set } = player;
let onError: (error: unknown) => void = console.error;
export const setErrorHandler = (fn: typeof onError) => (onError = fn);

const audio = new Audio();
audio.preload = 'auto';

/** 0.05 s of silence. See unlock(). */
const SILENCE =
  'data:audio/wav;base64,UklGRlQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YTAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIA=';

let loadedKey: string | null = null;
let url: string | null = null;
let ready: { key: string; url: string } | null = null;
/** Songs in a row that could not be played, while the queue goes on by itself. null = it does not go on. */
let failures: number | null = null;
/** Increases with every new request, so that a slow, outdated one can be dropped. */
let request = 0;
let unlocked = false;
/** Paused while the app was out of sight. See resume(). */
let stale = false;

/**
 * iOS lets an audio element start only during a tap. Reading the song takes a moment,
 * so the element is started with silence right in the tap and may then play anything.
 */
function unlock() {
  if (unlocked) return;
  unlocked = true;
  if (loadedKey) return;
  audio.src = SILENCE;
  audio.play().catch(() => (unlocked = false));
}

/** Next (or previous) song that still exists. null = the queue is at its end. */
export function neighbour(
  queue: string[],
  current: string,
  step: 1 | -1,
  wrap: boolean,
  exists: (key: string) => boolean,
): string | null {
  const start = queue.indexOf(current);
  for (let n = 1; n <= queue.length; n++) {
    const raw = start + n * step;
    if (!wrap && (raw < 0 || raw >= queue.length)) return null;
    const key = queue[((raw % queue.length) + queue.length) % queue.length];
    if (exists(key)) return key;
  }
  return null;
}

const step = (direction: 1 | -1, wrap: boolean, from = get().current) =>
  from ? neighbour(get().queue, from, direction, wrap, (k) => !!findSong(k)) : null;

/**
 * Tells iOS that this is a music player. Otherwise it takes the sound output away from a paused app that it
 * puts to sleep, and playing on is then silent. Repeated, because iOS may forget it during a long pause.
 */
function claimSound() {
  const { audioSession } = navigator as Navigator & { audioSession?: { type: string } };
  if (audioSession) audioSession.type = 'playback';
}

/** Points the element at a song. Stays synchronous: iOS allows nothing slower on a locked phone. */
function start(key: string, source: string, from = 0) {
  if (url && url !== source) URL.revokeObjectURL(url);
  url = source;
  stale = false;
  claimSound();
  loadedKey = key;
  audio.src = source;
  if (from) audio.addEventListener('loadedmetadata', () => loadedKey === key && (audio.currentTime = from), { once: true });
  set({ current: key, loading: false });
  clock.set({ position: from, duration: findSong(key)?.duration ?? 0 });
  updateMediaSession();
  void saveSession();
  audio.play().catch((error: DOMException) => {
    // A file that cannot be played is handled by the "error" event.
    if (error.name !== 'AbortError' && error.name !== 'NotSupportedError') set({ playing: false });
  });
  void prepareNext();
}

/**
 * Goes on after a pause. Once iOS has put a paused app to sleep or the headphones have changed, the element
 * may "play" without any sound (WebKit bug 295518). Giving it the same song again connects it anew.
 */
function resume(reconnect = stale, from = audio.ended ? 0 : audio.currentTime) {
  if (reconnect && audio.paused && loadedKey && url) return start(loadedKey, url, from);
  claimSound();
  if (audio.currentTime !== from) audio.currentTime = from;
  audio.play().catch(() => {});
}

/** Loads the following song in advance, so it can follow without a gap. */
async function prepareNext() {
  const key = step(1, get().repeat !== 'off');
  if (ready?.key === key) return;
  if (ready) URL.revokeObjectURL(ready.url);
  ready = null;
  if (!key || key === loadedKey) return;
  const mine = request;
  try {
    const blob = await getAudio(key);
    if (mine === request && !ready && key === step(1, get().repeat !== 'off')) ready = { key, url: URL.createObjectURL(blob) };
  } catch {
    // Reported when its turn comes, if it still fails.
  }
}

async function load(key: string, from = 0) {
  const mine = ++request;
  if (ready?.key === key) {
    const { url: source } = ready;
    ready = null;
    return start(key, source, from);
  }
  audio.pause();
  const before = { current: get().current, clock: clock.get() };
  set({ current: key, loading: true });
  clock.set({ position: from, duration: findSong(key)?.duration ?? 0 });
  try {
    const blob = await getAudio(key);
    if (mine === request) start(key, URL.createObjectURL(blob), from);
  } catch (error) {
    if (mine !== request) return;
    set({ loading: false, playing: false, current: before.current });
    clock.set(before.clock);
    throw error;
  }
}

export function play(key: string) {
  const song = findSong(key);
  if (!song) return;
  unlock();
  if (key === get().current && key === loadedKey) return toggle();
  const { queue } = get();
  set({ queue: queueFor(song) });
  failures = null;
  load(key).catch((error) => {
    set({ queue });
    onError(error);
  });
}

export function toggle() {
  const { current, loading } = get();
  if (!current || loading) return;
  if (loadedKey !== current) {
    unlock();
    const { position, duration } = clock.get();
    // A song that had played to its end starts again.
    load(current, duration && position > duration - 1 ? 0 : position).catch(onError);
  } else if (audio.paused) {
    resume();
  } else {
    audio.pause();
  }
}

export function next() {
  unlock();
  const key = step(1, true);
  if (key === loadedKey) return restart();
  failures = null;
  if (key) load(key).catch(onError);
}

export function previous() {
  unlock();
  if (loadedKey && audio.currentTime > 3) return restart();
  const key = step(-1, true);
  if (key === loadedKey) return restart();
  failures = null;
  if (key) load(key).catch(onError);
}

function restart() {
  if (!loadedKey) return;
  resume(stale, 0);
}

export function seek(position: number) {
  clock.set({ position });
  if (loadedKey === get().current && Number.isFinite(audio.duration)) {
    audio.currentTime = Math.min(position, audio.duration);
  }
  updatePosition();
}

export function cycleRepeat() {
  const order: Repeat[] = ['off', 'all', 'one'];
  set({ repeat: order[(order.indexOf(get().repeat) + 1) % 3] });
  if (loadedKey) void prepareNext();
  void saveSession();
}

function stop() {
  request++;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  unlocked = false;
  if (url) URL.revokeObjectURL(url);
  if (ready) URL.revokeObjectURL(ready.url);
  url = ready = loadedKey = null;
  set({ current: null, queue: [], playing: false, loading: false });
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
  void saveSession();
}

/** The song played to its end. */
async function advance() {
  if (get().repeat === 'one') return restart();
  const key = step(1, get().repeat === 'all');
  if (key && key === loadedKey) return restart();
  failures = 0;
  await follow();
}

/** Plays the next song that works. Those that do not are skipped, once around the queue at most. */
async function follow() {
  for (let key = step(1, get().repeat === 'all'); key; key = step(1, get().repeat === 'all', key)) {
    try {
      return await load(key);
    } catch (error) {
      onError(error);
      failures = (failures ?? 0) + 1;
      if (failures >= get().queue.length) return;
    }
  }
}

audio.addEventListener('ended', () => {
  if (loadedKey) void advance();
});
audio.addEventListener('play', () => loadedKey && set({ playing: true }));
audio.addEventListener('pause', () => {
  if (document.hidden) stale = true;
  set({ playing: false });
  void saveSession();
});
audio.addEventListener('durationchange', () => {
  if (loadedKey && Number.isFinite(audio.duration)) clock.set({ duration: audio.duration });
  updatePosition();
});
audio.addEventListener('error', () => {
  if (!loadedKey || !audio.src) return;
  set({ playing: false });
  onError(new Error('unplayable'));
  if (failures !== null && ++failures < get().queue.length) void follow();
});

const isIosApp = 'standalone' in navigator && navigator.standalone === true;
let saved = 0;
audio.addEventListener('timeupdate', () => {
  if (!loadedKey || loadedKey !== get().current) return;
  clock.set({ position: audio.currentTime });
  if (Date.now() - saved > 5000) void saveSession();
  // iOS may suspend a Home Screen app the moment its sound ends (WebKit bug 261858).
  // On a locked phone the next song therefore starts just before the end.
  const left = audio.duration - audio.currentTime;
  if (isIosApp && document.hidden && !audio.paused && left < 0.35 && audio.currentTime > 1) {
    if (get().repeat === 'one' || ready) void advance();
  }
});

// ---------- Lock screen ----------

let artwork: string | null = null;

function updateMediaSession() {
  if (!('mediaSession' in navigator)) return;
  const track = get().current && findSong(get().current!);
  if (!track) return;
  if (artwork) URL.revokeObjectURL(artwork);
  artwork = track.cover ? URL.createObjectURL(track.cover) : null;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title,
    artist: track.artist,
    album: track.album,
    artwork: [
      artwork
        ? { src: artwork, sizes: '512x512', type: 'image/jpeg' }
        : { src: new URL('no-cover.png', document.baseURI).href, sizes: '512x512', type: 'image/png' },
    ],
  });
}

function updatePosition() {
  if (!('mediaSession' in navigator) || !Number.isFinite(audio.duration) || !audio.duration) return;
  navigator.mediaSession.setPositionState?.({
    duration: audio.duration,
    position: Math.min(audio.currentTime, audio.duration),
    playbackRate: 1,
  });
}

/**
 * iOS forgets buttons registered before the page is the one "now playing" and shows a plain
 * ±10 s skip instead. So they are registered again whenever playback starts or the app returns.
 */
function registerButtons() {
  if (!('mediaSession' in navigator)) return;
  const on = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch {
      // Older systems do not know every action.
    }
  };
  // Also what headphones send when they are put back in.
  on('play', () => resume(true));
  on('pause', () => audio.pause());
  on('seekto', (d) => d.seekTime != null && seek(d.seekTime));
  // iOS has room for one pair only: skipping by seconds would push out previous and next.
  on('seekbackward', null);
  on('seekforward', null);
  on('previoustrack', previous);
  on('nexttrack', next);
}
registerButtons();
audio.addEventListener('playing', () => {
  if (!loadedKey) return;
  failures = 0;
  registerButtons();
  updatePosition();
});
addEventListener('pageshow', registerButtons);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && audio.paused) stale = true;
  if (!document.hidden) registerButtons();
  else if (get().current) void saveSession();
});

// ---------- Continue where you left off ----------

interface Session extends Pick<PlayerState, 'current' | 'queue' | 'repeat'> {
  position: number;
}

async function saveSession() {
  saved = Date.now();
  const { current, queue, repeat } = get();
  const session: Session = { current, queue, repeat, position: clock.get().position };
  // Not worth a message; it is saved again in a few seconds.
  await db((d) => d.put('kv', session, 'session')).catch(console.warn);
}

export async function restoreSession() {
  const session = (await db((d) => d.get('kv', 'session'))) as Session | undefined;
  if (!session) return;
  // Version 1 stored "local:<id>".
  session.queue = session.queue.map((id) => id.replace('local:', ''));
  session.current &&= session.current.replace('local:', '');
  const track = session.current && findSong(session.current);
  set({ repeat: session.repeat, ...(track ? { current: session.current, queue: session.queue } : {}) });
  if (track) clock.set({ position: session.position, duration: track.duration });
}

setRemovedHandler((keys) => {
  const { current } = get();
  if (current && keys.includes(current)) stop();
  else if (ready && keys.includes(ready.key)) void prepareNext();
});

// A cover found later by rescan() also belongs on the lock screen.
let shownCover: Blob | undefined;
library.subscribe(() => {
  const cover = loadedKey ? findSong(loadedKey)?.cover : undefined;
  if (cover === shownCover) return;
  shownCover = cover;
  if (cover) updateMediaSession();
});
