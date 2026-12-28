import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { songCount, t } from '../i18n';
import { commonAlbum, findSong, importFiles, library, moveSongs } from '../library';
import { player } from '../player';
import { Cover } from './Cover';
import { notify, reportError, toast } from './feedback';
import { Icon } from './icons';
import { AlbumPage, HomePage, type Tab } from './Library';
import { Pages, type PagesHandle } from './Pages';
import { picker, pickFiles, type PickKind } from './picker';
import { Player } from './Player';
import { Settings } from './Settings';
import { CurrentSheet, type SheetState } from './sheets';
import { useSongDrag } from './useSongDrag';

const AUDIO_TYPES = 'audio/*,.mp3,.m4a,.aac,.wav,.aif,.aiff,.flac,.ogg,.opus,.caf';

export function App() {
  const folders = library.use((s) => s.folders);
  const importing = library.use((s) => s.importing);
  const hasPlayer = player.use((s) => s.current !== null);
  const [tab, setTab] = useState<Tab>('local');
  /** The page above the library, if any. */
  const [upper, setUpper] = useState<'settings' | { folderId: string } | null>(null);
  const [query, setQuery] = useState('');
  const [albumQuery, setAlbumQuery] = useState('');
  const [found, setFound] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const waiting = picker.use((s) => s.waiting);
  const openSheet = useCallback((s: SheetState) => setSheet(s), []);
  const pages = useRef<PagesHandle>(null);
  const back = () => pages.current?.back();

  const album = upper && upper !== 'settings' ? folders.find((f) => f.id === upper.folderId) : undefined;

  const { drag, handlers } = useSongDrag((song, target) => {
    const name = folders.find((f) => f.id === target)?.name;
    if (name) moveSongs([song.id], target).then(() => notify(t('movedTo', { f: name }))).catch(reportError);
  });

  const afterRender = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    afterRender.current?.();
    afterRender.current = null;
  });

  const showTab = (next: Tab) => {
    setTab(next);
    setQuery('');
    afterRender.current = () => scrollTo(0, 0);
  };

  const openAlbum = (folderId: string) => {
    setUpper({ folderId });
    setAlbumQuery('');
  };

  /** Shows a song in its album, or in the main list if it has none. */
  const locate = (id: string) => {
    const folderId = findSong(id)?.folderId;
    if (folderId) {
      openAlbum(folderId);
    } else {
      setUpper(null);
      setTab('local');
      setQuery('');
    }
    setFound(null);
    afterRender.current = () => {
      setFound(id);
      const row = document.querySelector(`${folderId ? '.over' : '.pages'} [data-song="${id}"]`)?.getBoundingClientRect();
      const bottom = document.querySelector('.player')?.getBoundingClientRect().top ?? innerHeight;
      if (row) scrollTo(0, scrollY + row.top - (bottom - row.height) / 2);
    };
  };

  const pick = (kind: PickKind) => {
    const target = album?.id ?? null;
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
      const { added, known, failed } = await importFiles(picked, target);
      const report = [
        added.length && t('imported', { n: songCount(added.length) }),
        known && t('importKnown', { n: songCount(known) }),
        failed && t('importFailed', { n: songCount(failed) }),
      ].filter(Boolean);
      notify(report.join('. ') || t('errNoAudio'));
      const loose = added.length > 0 && added.every((s) => s.folderId === null);
      const name = loose ? commonAlbum(added) : null;
      if (name) setSheet({ type: 'album', name, songs: added });
      if (tab !== 'local') showTab('local');
    } catch (error) {
      reportError(error);
    }
  };

  const addMusic = () => openSheet(waiting ? { type: 'waiting', kind: waiting } : { type: 'add' });
  const className = `app ${hasPlayer ? 'has-player' : ''}`;
  const list = { found, open: openSheet, onAdd: addMusic };

  return (
    <div className="shell">
      <Lights />
      <Pages
        ref={pages}
        inert={!!sheet}
        swipe={!sheet}
        onBack={() => setUpper(null)}
        main={
          <div className={className}>
            <HomePage
              {...list}
              tab={tab}
              onTab={showTab}
              onSettings={() => setUpper('settings')}
              onFolder={openAlbum}
              query={query}
              onQuery={setQuery}
              drag={drag}
              handlers={handlers}
            />
          </div>
        }
        upper={
          upper === 'settings' ? (
            <div className={className}>
              <header className="top">
                <button className="round" onClick={back} aria-label={t('back')}><Icon name="back" /></button>
                <h1>{t('settings')}</h1>
              </header>
              <Settings />
            </div>
          ) : album ? (
            <div className={className}>
              <AlbumPage {...list} key={album.id} folder={album} onBack={back} query={albumQuery} onQuery={setAlbumQuery} />
            </div>
          ) : null
        }
      />

      <Player onShare={(id) => openSheet({ type: 'share', id })} onLocate={locate} />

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
    </div>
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
