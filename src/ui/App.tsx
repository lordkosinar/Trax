import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { providerName } from '../cloud';
import { cloudStatus } from '../cloud/auth';
import { songCount, t, type TextKey } from '../i18n';
import {
  cancelDownload, download, downloadCloudFolder, downloadedCopy, importFiles, library, localKey, moveSong,
  refreshCloud, removeDownload, setSort, sortTracks, trackOfItem, trackOfSong, type Track,
} from '../library';
import { play, player } from '../player';
import type { Origin, Provider } from '../types';
import { Cover } from './Cover';
import { notify, reportError, toast } from './feedback';
import { Icon, type IconName } from './icons';
import { Player } from './Player';
import { Settings } from './Settings';
import { CurrentSheet, startConnect, type SheetState } from './sheets';
import { useSongDrag } from './useSongDrag';

type Tab = 'local' | Provider | 'icloud' | 'favorites';
const tabs: Tab[] = ['local', 'dropbox', 'drive', 'icloud', 'favorites'];
const tabName = (tab: Tab) =>
  tab === 'local' || tab === 'favorites' ? t(tab) : tab === 'drive' ? 'Drive' : tab === 'dropbox' ? 'Dropbox' : 'iCloud';
const isProvider = (tab: Tab): tab is Provider => tab === 'dropbox' || tab === 'drive';

const originText: Record<Origin, TextKey> = { dropbox: 'fromDropbox', drive: 'fromDrive', icloud: 'fromIcloud' };
const AUDIO_TYPES = 'audio/*,.mp3,.m4a,.aac,.wav,.aif,.aiff,.flac,.ogg,.opus,.caf';

const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent);
const isInstalled = matchMedia('(display-mode: standalone)').matches;

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();
const matches = (query: string, ...texts: string[]) => texts.some((x) => plain(x).includes(plain(query)));

function countBy<K>(keys: K[]): Map<K, number> {
  const counts = new Map<K, number>();
  for (const k of keys) counts.set(k, (counts.get(k) ?? 0) + 1);
  return counts;
}

export function App() {
  const state = library.use((s) => s);
  const status = cloudStatus.use((s) => s);
  const hasPlayer = player.use((s) => s.current !== null);
  const [tab, setTab] = useState<Tab>('local');
  /** Id of a local folder or name of a cloud folder. */
  const [folder, setFolder] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState<'library' | 'settings'>('library');
  const [menu, setMenu] = useState(false);
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [refreshing, setRefreshing] = useState<Provider | null>(null);
  const files = useRef<HTMLInputElement>(null);
  const directory = useRef<HTMLInputElement>(null);
  const openSheet = useCallback((s: SheetState) => setSheet(s), []);

  const { drag, handlers } = useSongDrag((track, folderId) => {
    const target = state.folders.find((f) => f.id === folderId);
    if (!track.song || !target) return;
    moveSong(track.song.id, folderId).then(() => notify(t('movedTo', { f: target.name }))).catch(reportError);
  });

  const refresh = useCallback((p: Provider) => {
    setRefreshing(p);
    refreshCloud(p).catch(reportError).finally(() => setRefreshing(null));
  }, []);
  const connectedTab = isProvider(tab) && status[tab] === 'on' ? tab : null;
  useEffect(() => {
    if (connectedTab && navigator.onLine) refresh(connectedTab);
  }, [connectedTab, refresh]);

  const go = (next: Tab) => {
    setTab(next);
    setFolder(null);
    setQuery('');
    scrollTo(0, 0);
  };
  const enter = (id: string | null) => {
    setFolder(id);
    setQuery('');
    scrollTo(0, 0);
  };

  const onFiles = async (list: FileList | null) => {
    const picked = [...(list ?? [])];
    setSheet(null);
    if (!picked.length) return;
    const localFolder = tab === 'local' ? folder : null;
    try {
      const n = await importFiles(picked, { folderId: localFolder, origin: tab === 'icloud' ? 'icloud' : null });
      notify(n ? t('imported', { n: songCount(n) }) : t('errNoAudio'));
      if (n && tab !== 'icloud' && tab !== 'local') go('local');
    } catch (error) {
      reportError(error);
    }
  };

  // ---------- What the current tab shows ----------
  const localFolder = tab === 'local' && folder ? state.folders.find((f) => f.id === folder) : undefined;
  const cloudItems = isProvider(tab) ? state.cloud.filter((x) => x.provider === tab) : [];
  let tracks: Track[] = [];
  if (tab === 'local') {
    tracks = state.songs
      .filter((s) => (folder ? s.folderId === folder : query ? true : s.folderId === null))
      .map(trackOfSong);
  } else if (tab === 'icloud') {
    tracks = state.songs.filter((s) => s.origin === 'icloud').map(trackOfSong);
  } else if (tab === 'favorites') {
    tracks = [...state.songs.map(trackOfSong), ...state.cloud.map(trackOfItem)].filter((x) => x.fav);
  } else {
    tracks = cloudItems.filter((x) => (folder !== null ? x.folder === folder : query ? true : !x.folder)).map(trackOfItem);
  }
  if (query) {
    tracks = tracks.filter((x) =>
      matches(query, x.title, x.artist, x.album, x.song?.fileName ?? x.item?.name ?? ''),
    );
  }
  tracks = sortTracks(tracks, state.sort);

  let folders: { id: string; name: string; count: number }[] = [];
  if (folder === null) {
    if (tab === 'local') {
      const counts = countBy(state.songs.map((s) => s.folderId));
      folders = state.folders.map((f) => ({ id: f.id, name: f.name, count: counts.get(f.id) ?? 0 }));
    } else if (isProvider(tab)) {
      const counts = countBy(cloudItems.map((x) => x.folder).filter(Boolean));
      folders = [...counts].map(([name, count]) => ({ id: name, name, count }));
    }
    folders = folders
      .filter((f) => !query || matches(query, f.name))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  }

  const nothing = !tracks.length && !folders.length;
  const title = page === 'settings' ? t('settings') : (localFolder?.name ?? folder ?? t('library'));
  const canSwipeMenu = !drag && !sheet;

  return (
    <EdgeSwipe enabled={canSwipeMenu} open={menu} onChange={setMenu}>
      <div className={`app ${hasPlayer ? 'has-player' : ''}`} inert={menu || !!sheet}>
        <header className="top">
          <button
            className="round"
            onClick={() => (folder !== null && page === 'library' ? enter(null) : setMenu(true))}
            aria-label={t(folder !== null && page === 'library' ? 'back' : 'menu')}
          >
            <Icon name={folder !== null && page === 'library' ? 'back' : 'menu'} />
          </button>
          <h1>{title}</h1>
          {page === 'library' && (
            <>
              <button
                className="sort"
                onClick={() => setSort(state.sort === 'newest' ? 'oldest' : 'newest').catch(reportError)}
              >
                <Icon name="sort" size={16} /> {t(state.sort)}
              </button>
              <button className="round accent" onClick={() => openSheet({ type: 'add' })} aria-label={t('add')}>
                <Icon name="plus" />
              </button>
            </>
          )}
        </header>

        {page === 'settings' ? (
          <Settings open={openSheet} />
        ) : (
          <main>
            <nav className="tabs">
              {tabs.map((x) => (
                <button key={x} className={`tab ${x}`} aria-current={x === tab ? 'page' : undefined} onClick={() => go(x)}>
                  {tabName(x)}
                </button>
              ))}
            </nav>
            <div className="search">
              <Icon name="search" size={18} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('search')}
                aria-label={t('search')}
                enterKeyHint="search"
                autoCorrect="off"
              />
              {query && (
                <button onClick={() => setQuery('')} aria-label={t('clear')}><Icon name="close" size={16} /></button>
              )}
            </div>

            {isIos && !isInstalled && tab === 'local' && !folder && (
              <aside className="hint"><strong>{t('installTitle')}</strong><p>{t('installText')}</p></aside>
            )}

            {connectedTab && (
              <div className="cloud-bar">
                <span role="status">{refreshing === connectedTab ? t('loadingCloud') : songCount(cloudItems.length)}</span>
                {folder ? (
                  <button
                    className="pill-button"
                    onClick={() => downloadCloudFolder(connectedTab, folder).catch(reportError)}
                  >
                    <Icon name="download" size={16} /> {t('downloadFolder')}
                  </button>
                ) : (
                  <button className="pill-button" disabled={!!refreshing} onClick={() => refresh(connectedTab)}>
                    <Icon name="refresh" size={16} /> {t('refresh')}
                  </button>
                )}
              </div>
            )}

            {isProvider(tab) && !connectedTab && (
              <Empty title={t('connectTitle', { p: providerName[tab] })} text={t('connectText', { p: providerName[tab] })}>
                <button className="primary" onClick={() => startConnect(tab, openSheet)}>
                  {t(status[tab] === 'expired' ? 'reconnect' : 'connect')}
                </button>
              </Empty>
            )}
            {tab === 'icloud' && !query && (
              <Empty title={t('icloudTitle')} text={t('icloudText')}>
                <button className="primary" onClick={() => files.current?.click()}>{t('icloudPick')}</button>
              </Empty>
            )}

            <ul className="list">
              {folders.map((f) => (
                <li
                  key={f.id}
                  className={`row folder ${drag?.folderId === f.id ? 'target' : ''}`}
                  data-folder={tab === 'local' ? f.id : undefined}
                >
                  <button className="row-main" onClick={() => enter(f.id)}>
                    <span className="folder-icon"><Icon name="folder" size={24} /></span>
                    <span className="row-text"><strong>{f.name}</strong><small>{songCount(f.count)}</small></span>
                  </button>
                  {tab === 'local' && (
                    <button
                      className="mini"
                      aria-label={`${t('more')}: ${f.name}`}
                      onClick={() => openSheet({ type: 'folder', folder: state.folders.find((x) => x.id === f.id)! })}
                    >
                      <Icon name="more" />
                    </button>
                  )}
                </li>
              ))}
              {tab === 'local' && folder === null && !query && (
                <li>
                  <button className="row new-folder" onClick={() => openSheet({ type: 'newFolder' })}>
                    <span className="folder-icon"><Icon name="folderPlus" size={24} /></span>
                    {t('newFolder')}
                  </button>
                </li>
              )}
              {tracks.map((track) => (
                <TrackRow
                  key={track.key}
                  track={track}
                  lifted={drag?.track.key === track.key}
                  open={openSheet}
                  drag={tab === 'local' && folder === null ? handlers(track) : undefined}
                />
              ))}
            </ul>

            {state.ready && query && nothing && <p className="nothing">{t('noResults', { q: query })}</p>}
            {state.ready && !query && nothing && tab === 'local' && (
              folder ? <p className="nothing">{t('emptyFolder')}</p> : null
            )}
            {state.ready && !query && tab === 'local' && !folder && !state.songs.length && (
              <Empty title={t('emptyTitle')} text={t('emptyText')}>
                <button className="primary" onClick={() => openSheet({ type: 'add' })}>{t('add')}</button>
              </Empty>
            )}
            {!query && nothing && tab === 'favorites' && <p className="nothing">{t('emptyFavorites')}</p>}
            {!query && nothing && connectedTab && !refreshing && <p className="nothing">{t('emptyCloud')}</p>}
          </main>
        )}
      </div>

      <Player onShare={(key) => openSheet({ type: 'share', key })} />

      <aside className="menu glass" inert={!menu} aria-label={t('menu')}>
        <p className="brand">Trax</p>
        {(['library', 'settings'] as const).map((x) => (
          <button
            key={x}
            className="option"
            aria-current={page === x ? 'page' : undefined}
            onClick={() => {
              setPage(x);
              if (x === 'library') go('local');
              setMenu(false);
            }}
          >
            <Icon name={(x === 'library' ? 'file' : 'settings') satisfies IconName} /> <span>{t(x)}</span>
          </button>
        ))}
      </aside>

      {sheet && (
        <CurrentSheet
          key={sheet.type}
          sheet={sheet}
          open={openSheet}
          close={() => setSheet(null)}
          pickFiles={(kind) => (kind === 'files' ? files : directory).current?.click()}
        />
      )}
      {drag && (
        <div className="ghost glass" style={{ translate: `${drag.x}px ${drag.y}px` }}>
          <Cover track={drag.track} /> {drag.track.title}
        </div>
      )}
      <Toast importing={state.importing} />
      <input ref={files} type="file" multiple hidden accept={AUDIO_TYPES}
        onChange={(e) => { void onFiles(e.target.files); e.target.value = ''; }} />
      <input ref={directory} type="file" multiple hidden {...{ webkitdirectory: '' }}
        onChange={(e) => { void onFiles(e.target.files); e.target.value = ''; }} />
    </EdgeSwipe>
  );
}

function Empty({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      <p>{text}</p>
      {children}
    </div>
  );
}

function Toast({ importing }: { importing: { done: number; total: number } | null }) {
  const text = toast.use((s) => s.text);
  const shown = importing ? t('importing', { a: importing.done, b: importing.total }) : text;
  return <div className={`toast glass ${shown ? 'shown' : ''}`} role="status">{shown}</div>;
}

function TrackRow({ track, lifted, open, drag }: {
  track: Track;
  lifted: boolean;
  open: (s: SheetState) => void;
  drag?: ReturnType<ReturnType<typeof useSongDrag>['handlers']>;
}) {
  const isCurrent = player.use((s) => s.current === track.key);
  const playing = player.use((s) => s.playing);
  const progress = library.use((s) => s.downloads[track.key]);
  const copy = track.item ? downloadedCopy(track.key) : undefined;
  const details = [track.artist, track.album].filter(Boolean).join(' · ');
  const label = track.song?.origin ? t(originText[track.song.origin]) : '';
  return (
    <li className={`row ${isCurrent ? 'current' : ''} ${lifted ? 'lifted' : ''}`}>
      <button className="row-main" onClick={() => play(track.key)} {...drag}>
        <span className="cover-box">
          <Cover track={track} />
          {isCurrent && <span className={`bars ${playing ? 'moving' : ''}`}><i /><i /><i /></span>}
        </span>
        <span className="row-text">
          <strong>{track.title}</strong>
          {details && <small>{details}</small>}
          {label && <small className={`origin ${track.song!.origin}`}>{label}</small>}
        </span>
      </button>
      {track.item && (
        progress !== undefined ? (
          <button
            className="mini progress"
            style={{ '--done': `${progress * 100}%` } as React.CSSProperties}
            onClick={() => cancelDownload(track.key)}
            aria-label={`${t('cancelDownload')}: ${track.title}`}
          >
            <Icon name="close" size={14} />
          </button>
        ) : (
          <button
            className={`mini ${copy ? 'active' : ''}`}
            onClick={() => (copy ? removeDownload(track.key) : download(track.key)).catch(reportError)}
            aria-label={`${t(copy ? 'removeDownload' : 'download')}: ${track.title}`}
          >
            <Icon name={copy ? 'check' : 'download'} size={20} />
          </button>
        )
      )}
      <button
        className="mini"
        onClick={() => open({ type: 'share', key: track.key })}
        aria-label={`${t('share')}: ${track.title}`}
      >
        <Icon name="share" size={20} />
      </button>
      {track.song && (
        <button
          className="mini"
          onClick={() => open({ type: 'track', key: localKey(track.song!.id) })}
          aria-label={`${t('more')}: ${track.title}`}
        >
          <Icon name="more" />
        </button>
      )}
    </li>
  );
}

/** Opens the side menu by a swipe from the left edge and closes it by a tap outside or a swipe back. */
function EdgeSwipe({ enabled, open, onChange, children }: {
  enabled: boolean;
  open: boolean;
  onChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return (
    <div
      className={`shell ${open ? 'menu-open' : ''}`}
      onPointerDown={(e) => {
        start.current = enabled && (open || e.clientX < 28) ? { x: e.clientX, y: e.clientY } : null;
      }}
      onPointerMove={(e) => {
        const s = start.current;
        if (!s) return;
        const dx = e.clientX - s.x;
        if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(e.clientY - s.y)) return;
        start.current = null;
        onChange(dx > 0);
      }}
    >
      {children}
      {open && <button className="menu-scrim" onClick={() => onChange(false)} aria-label={t('close')} />}
    </div>
  );
}
