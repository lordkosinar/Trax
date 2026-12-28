import { songCount, t } from '../i18n';
import { folderCovers, library, setSort, sortFolders, sortFolderSongs, sortSongs } from '../library';
import { play, player } from '../player';
import type { Folder, Song } from '../types';
import { Cover, FolderCover } from './Cover';
import { reportError } from './feedback';
import { Icon } from './icons';
import { Marquee } from './Marquee';
import type { SheetState } from './sheets';
import type { DragState, useSongDrag } from './useSongDrag';

export type Tab = 'local' | 'favorites';
const tabs: Tab[] = ['local', 'favorites'];

const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent);
const isInstalled = matchMedia('(display-mode: standalone)').matches;

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();
const matches = (query: string, ...texts: string[]) => texts.some((x) => plain(x).includes(plain(query)));

interface ListProps {
  query: string;
  onQuery: (query: string) => void;
  found: string | null;
  open: (sheet: SheetState) => void;
  onAdd: () => void;
}

/** The whole library with its two tabs. */
export function HomePage({ tab, onTab, onSettings, ...list }: ListProps & HomeProps & {
  tab: Tab;
  onTab: (tab: Tab) => void;
  onSettings: () => void;
}) {
  return (
    <>
      <header className="top">
        <img className="logo" src="./icon-192.png" alt="Trax" width={40} height={40} />
        <h1>{t('library')}</h1>
        <button className="round" onClick={onSettings} aria-label={t('settings')}><Icon name="settings" size={21} /></button>
        <AddButton onAdd={list.onAdd} />
      </header>
      <main>
        <nav className="tabs">
          {tabs.map((x) => (
            <button key={x} className={`tab ${x}`} aria-current={x === tab ? 'page' : undefined} onClick={() => onTab(x)}>
              {t(x)}
            </button>
          ))}
          <SortButton />
        </nav>
        <SongList {...list} tab={tab} />
      </main>
    </>
  );
}

/** The songs of one album. */
export function AlbumPage({ onBack, ...list }: ListProps & { folder: Folder; onBack: () => void }) {
  const songs = library.use((s) => s.songs).filter((x) => x.folderId === list.folder.id);
  // An album added as a whole has one order of its own.
  const sortable = songs.some((s) => s.position === undefined);
  return (
    <>
      <header className="top">
        <button className="round" onClick={onBack} aria-label={t('back')}><Icon name="back" /></button>
        <h1>{list.folder.name}</h1>
        <AddButton onAdd={list.onAdd} />
      </header>
      <main>
        <div className="tabs album-info"><b className="badge">{t('album')}</b>{songCount(songs.length)}{sortable && <SortButton />}</div>
        <SongList {...list} tab="local" />
      </main>
    </>
  );
}

const AddButton = ({ onAdd }: { onAdd: () => void }) => (
  <button className="round accent" onClick={onAdd} aria-label={t('add')}><Icon name="plus" /></button>
);

function SortButton() {
  const sort = library.use((s) => s.sort);
  return (
    <button className="sort" onClick={() => setSort(sort === 'newest' ? 'oldest' : 'newest').catch(reportError)}>
      <Icon name="sort" size={16} /> {t(sort)}
    </button>
  );
}

interface HomeProps {
  drag: DragState | null;
  handlers: ReturnType<typeof useSongDrag>['handlers'];
  onFolder: (id: string) => void;
}

function SongList({ tab, folder, query, onQuery, found, open, onAdd, drag, handlers, onFolder }: ListProps & Partial<HomeProps> & {
  tab: Tab;
  /** Only the songs of this album. */
  folder?: Folder;
}) {
  const { songs, folders, sort, ready } = library.use((s) => s);
  const isHome = tab === 'local' && !folder;
  const shownSongs = (folder ? sortFolderSongs : sortSongs)(
    songs.filter((s) => {
      if (query && !matches(query, s.title, s.artist, s.album, s.fileName)) return false;
      if (tab === 'favorites') return s.fav;
      return folder ? s.folderId === folder.id : !!query || s.folderId === null;
    }),
    sort,
  );
  const shownFolders = isHome ? sortFolders(folders.filter((f) => !query || matches(query, f.name)), sort) : [];
  const nothing = !shownSongs.length && !shownFolders.length;

  return (
    <>
      <div className="search">
        <Icon name="search" size={18} />
        <input
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder={t('search')}
          aria-label={t('search')}
          enterKeyHint="search"
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          autoCorrect="off"
        />
        {query && (
          <button onClick={() => onQuery('')} aria-label={t('clear')}><Icon name="close" size={16} /></button>
        )}
      </div>

      {isIos && !isInstalled && isHome && (
        <aside className="hint"><strong>{t('installTitle')}</strong><p>{t('installText')}</p></aside>
      )}

      <ul className="list">
        {shownFolders.map((f) => (
          <FolderRow
            key={f.id}
            folder={f}
            songs={sortFolderSongs(songs.filter((s) => s.folderId === f.id), sort)}
            target={drag?.folderId === f.id}
            enter={() => onFolder?.(f.id)}
            open={open}
          />
        ))}
        {isHome && !query && (
          <li>
            <button className="row new-folder" onClick={() => open({ type: 'newFolder' })}>
              <span className="folder-icon"><Icon name="folderPlus" size={24} /></span>
              {t('newFolder')}
            </button>
          </li>
        )}
        {shownSongs.map((song) => (
          <SongRow
            key={song.id}
            song={song}
            lifted={!folder && drag?.song.id === song.id}
            found={found === song.id}
            open={open}
            drag={isHome ? handlers?.(song) : undefined}
          />
        ))}
      </ul>

      {ready && query && nothing && <p className="nothing">{t('noResults', { q: query })}</p>}
      {ready && !query && folder && nothing && <p className="nothing">{t('emptyFolder')}</p>}
      {ready && !query && tab === 'favorites' && nothing && <p className="nothing">{t('emptyFavorites')}</p>}
      {ready && !query && isHome && !songs.length && (
        <div className="empty">
          <h2>{t('emptyTitle')}</h2>
          <p>{t('emptyText')}</p>
          <button className="primary" onClick={onAdd}>{t('add')}</button>
        </div>
      )}
    </>
  );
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

function SongRow({ song, lifted, found, open, drag }: {
  song: Song;
  lifted: boolean;
  found: boolean;
  open: (s: SheetState) => void;
  drag?: ReturnType<ReturnType<typeof useSongDrag>['handlers']>;
}) {
  const isCurrent = player.use((s) => s.current === song.id);
  const playing = player.use((s) => s.playing);
  const details = [song.artist, song.album].filter(Boolean).join(' · ');
  return (
    <li className={`row ${isCurrent ? 'current' : ''} ${lifted ? 'lifted' : ''} ${found ? 'found' : ''}`} data-song={song.id}>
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
