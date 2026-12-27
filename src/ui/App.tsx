import { useCallback, useRef, useState, type ReactNode } from 'react';
import { songCount, t } from '../i18n';
import {
  commonAlbum, folderCovers, importFiles, library, moveSongs, setSort, sortFolders, sortSongs,
} from '../library';
import { play, player } from '../player';
import type { Folder, Song } from '../types';
import { Cover, FolderCover } from './Cover';
import { notify, reportError, toast } from './feedback';
import { Icon } from './icons';
import { Marquee } from './Marquee';
import { picker, pickFiles, type PickKind } from './picker';
import { Player } from './Player';
import { Settings } from './Settings';
import { CurrentSheet, type SheetState } from './sheets';
import { useSongDrag } from './useSongDrag';

type Tab = 'local' | 'favorites';
const tabs: Tab[] = ['local', 'favorites'];

const AUDIO_TYPES = 'audio/*,.mp3,.m4a,.aac,.wav,.aif,.aiff,.flac,.ogg,.opus,.caf';

const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent);
const isInstalled = matchMedia('(display-mode: standalone)').matches;

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();
const matches = (query: string, ...texts: string[]) => texts.some((x) => plain(x).includes(plain(query)));

export function App() {
  const { songs, folders, sort, ready, importing } = library.use((s) => s);
  const hasPlayer = player.use((s) => s.current !== null);
  const [tab, setTab] = useState<Tab>('local');
  const [folderId, setFolderId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState<'library' | 'settings'>('library');
  const [menu, setMenu] = useState(false);
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const waiting = picker.use((s) => s.waiting);
  const openSheet = useCallback((s: SheetState) => setSheet(s), []);

  const { drag, handlers } = useSongDrag((song, target) => {
    const name = folders.find((f) => f.id === target)?.name;
    if (name) moveSongs([song.id], target).then(() => notify(t('movedTo', { f: name }))).catch(reportError);
  });

  const go = (next: Tab, folder: string | null = null) => {
    setTab(next);
    setFolderId(folder);
    setQuery('');
    scrollTo(0, 0);
  };

  const pick = (kind: PickKind) => {
    const target = tab === 'local' ? folderId : null;
    pickFiles({
      kind,
      accept: kind === 'files' ? AUDIO_TYPES : undefined,
      onFiles: (picked) => void addFiles(picked, target),
      onCancel: () => setSheet((open) => (open?.type === 'waiting' ? { type: 'add' } : open)),
    });
    setSheet({ type: 'waiting', kind });
  };

  const addFiles = async (picked: File[], target: string | null) => {
    setSheet((open) => (open?.type === 'waiting' ? null : open));
    try {
      const added = await importFiles(picked, target);
      notify(added.length ? t('imported', { n: songCount(added.length) }) : t('errNoAudio'));
      const loose = added.length > 0 && added.every((s) => s.folderId === null);
      const album = loose ? commonAlbum(added) : null;
      if (album) setSheet({ type: 'album', name: album, songs: added });
      if (tab !== 'local') go('local');
    } catch (error) {
      reportError(error);
    }
  };

  const folder = folders.find((f) => f.id === folderId);
  const inFolder = tab === 'local' && !!folder;
  const shownSongs = sortSongs(
    songs.filter((s) => {
      if (query && !matches(query, s.title, s.artist, s.album, s.fileName)) return false;
      if (tab === 'favorites') return s.fav;
      return inFolder ? s.folderId === folderId : !!query || s.folderId === null;
    }),
    sort,
  );
  const shownFolders =
    tab === 'local' && !inFolder
      ? sortFolders(folders.filter((f) => !query || matches(query, f.name)), sort)
      : [];
  const nothing = !shownSongs.length && !shownFolders.length;
  const canGoBack = page === 'library' && inFolder;

  return (
    <EdgeSwipe enabled={!drag && !sheet} open={menu} onChange={setMenu}>
      <Lights />
      <div className={`app ${hasPlayer ? 'has-player' : ''}`} inert={menu || !!sheet}>
        <header className="top">
          <button
            className="round"
            onClick={() => (canGoBack ? go('local') : setMenu(true))}
            aria-label={t(canGoBack ? 'back' : 'menu')}
          >
            <Icon name={canGoBack ? 'back' : 'menu'} />
          </button>
          <h1>{page === 'settings' ? t('settings') : inFolder ? folder.name : t('library')}</h1>
          {page === 'library' && (
            <>
              <button className="sort" onClick={() => setSort(sort === 'newest' ? 'oldest' : 'newest').catch(reportError)}>
                <Icon name="sort" size={16} /> {t(sort)}
              </button>
              <button className="round accent" onClick={() => openSheet(waiting ? { type: 'waiting', kind: waiting } : { type: 'add' })} aria-label={t('add')}>
                <Icon name="plus" />
              </button>
            </>
          )}
        </header>

        {page === 'settings' ? (
          <Settings />
        ) : (
          <main>
            <nav className="tabs">
              {tabs.map((x) => (
                <button key={x} className={`tab ${x}`} aria-current={x === tab ? 'page' : undefined} onClick={() => go(x)}>
                  {t(x)}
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

            {isIos && !isInstalled && tab === 'local' && !inFolder && (
              <aside className="hint"><strong>{t('installTitle')}</strong><p>{t('installText')}</p></aside>
            )}

            <ul className="list">
              {shownFolders.map((f) => (
                <FolderRow
                  key={f.id}
                  folder={f}
                  songs={sortSongs(songs.filter((s) => s.folderId === f.id), sort)}
                  target={drag?.folderId === f.id}
                  enter={() => go('local', f.id)}
                  open={openSheet}
                />
              ))}
              {tab === 'local' && !inFolder && !query && (
                <li>
                  <button className="row new-folder" onClick={() => openSheet({ type: 'newFolder' })}>
                    <span className="folder-icon"><Icon name="folderPlus" size={24} /></span>
                    {t('newFolder')}
                  </button>
                </li>
              )}
              {shownSongs.map((song) => (
                <SongRow
                  key={song.id}
                  song={song}
                  lifted={drag?.song.id === song.id}
                  open={openSheet}
                  drag={tab === 'local' && !inFolder ? handlers(song) : undefined}
                />
              ))}
            </ul>

            {ready && query && nothing && <p className="nothing">{t('noResults', { q: query })}</p>}
            {ready && !query && inFolder && nothing && <p className="nothing">{t('emptyFolder')}</p>}
            {ready && !query && tab === 'favorites' && nothing && <p className="nothing">{t('emptyFavorites')}</p>}
            {ready && !query && tab === 'local' && !inFolder && !songs.length && (
              <div className="empty">
                <h2>{t('emptyTitle')}</h2>
                <p>{t('emptyText')}</p>
                <button className="primary" onClick={() => openSheet(waiting ? { type: 'waiting', kind: waiting } : { type: 'add' })}>{t('add')}</button>
              </div>
            )}
          </main>
        )}
      </div>

      <Player onShare={(id) => openSheet({ type: 'share', id })} />

      <aside className="menu glass" inert={!menu} aria-label={t('menu')}>
        <p className="brand"><img src="./icon-192.png" alt="" width={52} height={52} /> Trax</p>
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
            <Icon name={x === 'library' ? 'file' : 'settings'} /> <span>{t(x)}</span>
          </button>
        ))}
      </aside>

      {sheet && (
        <CurrentSheet
          key={sheet.type}
          sheet={sheet}
          open={openSheet}
          close={() => setSheet(null)}
          pickFiles={pick}
        />
      )}
      {drag && (
        <div className="ghost glass" style={{ translate: `${drag.x}px ${drag.y}px` }}>
          <Cover song={drag.song} /> {drag.song.title}
        </div>
      )}
      <Toast importing={importing} waiting={!!waiting && !sheet} />
    </EdgeSwipe>
  );
}

function Toast({ importing, waiting }: { importing: { done: number; total: number } | null; waiting: boolean }) {
  const text = toast.use((s) => s.text);
  const shown = importing ? t('importing', { a: importing.done, b: importing.total }) : text || (waiting ? t('waiting') : '');
  return <div className={`toast glass ${shown ? 'shown' : ''}`} role="status">{shown}</div>;
}

/** The coloured background; stands still while paused. */
function Lights() {
  const playing = player.use((s) => s.playing);
  return <div className={`lights ${playing ? 'moving' : ''}`} aria-hidden="true"><i /><i /><i /></div>;
}

/** Marks what is playing; stands still while paused. */
function Bars({ playing, label }: { playing: boolean; label?: string }) {
  return (
    <span className={`bars ${playing ? 'moving' : ''}`} role={label && 'img'} aria-label={label}>
      <i /><i /><i />
    </span>
  );
}

function FolderRow({ folder, songs, target, enter, open }: {
  folder: Folder;
  songs: Song[];
  target: boolean;
  enter: () => void;
  open: (s: SheetState) => void;
}) {
  const covers = folderCovers(songs);
  const isCurrent = player.use((s) => songs.some((x) => x.id === s.current));
  const playing = player.use((s) => s.playing);
  return (
    <li className={`row folder ${isCurrent ? 'current' : ''} ${target ? 'target' : ''}`} data-folder={folder.id}>
      <button className="row-main" onClick={enter}>
        <span className="cover-box">
          {covers.length ? (
            <FolderCover covers={covers} />
          ) : (
            <span className="folder-icon"><Icon name="folder" size={24} /></span>
          )}
          {isCurrent && <Bars playing={playing} label={t('playingFrom')} />}
        </span>
        <span className="row-text">
          <strong>{folder.name}</strong>
          <small><b className="badge">{t('album')}</b> {songCount(songs.length)}</small>
        </span>
      </button>
      <button className="mini" aria-label={`${t('more')}: ${folder.name}`} onClick={() => open({ type: 'folder', folder })}>
        <Icon name="more" />
      </button>
    </li>
  );
}

function SongRow({ song, lifted, open, drag }: {
  song: Song;
  lifted: boolean;
  open: (s: SheetState) => void;
  drag?: ReturnType<ReturnType<typeof useSongDrag>['handlers']>;
}) {
  const isCurrent = player.use((s) => s.current === song.id);
  const playing = player.use((s) => s.playing);
  const details = [song.artist, song.album].filter(Boolean).join(' · ');
  return (
    <li className={`row ${isCurrent ? 'current' : ''} ${lifted ? 'lifted' : ''}`}>
      <button className="row-main" onClick={() => play(song.id)} {...drag}>
        <span className="cover-box">
          <Cover song={song} />
          {isCurrent && <Bars playing={playing} />}
        </span>
        <span className="row-text">
          <Marquee text={song.title} active={isCurrent && playing} />
          {details && <small>{details}</small>}
        </span>
      </button>
      <button className="mini" onClick={() => open({ type: 'share', id: song.id })} aria-label={`${t('share')}: ${song.title}`}>
        <Icon name="share" size={20} />
      </button>
      <button className="mini" onClick={() => open({ type: 'song', id: song.id })} aria-label={`${t('more')}: ${song.title}`}>
        <Icon name="more" />
      </button>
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
