import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { formatTime, t } from '../i18n';
import { library, toggleFavorite } from '../library';
import { clock, cycleRepeat, next, player, previous, seek, toggle } from '../player';
import { Cover, tintOf } from './Cover';
import { reportError } from './feedback';
import { Icon } from './icons';
import { Marquee } from './Marquee';
import { Record } from './Record';

export function Player({ onShare, onLocate }: { onShare: (id: string) => void; onLocate: (id: string) => void }) {
  const current = player.use((s) => s.current);
  const playing = player.use((s) => s.playing);
  const loading = player.use((s) => s.loading);
  const repeat = player.use((s) => s.repeat);
  const songs = library.use((s) => s.songs);
  // Opens by a tap or a swipe up and closes only by its arrow, never because the song changed.
  const [open, setOpen] = useState(false);
  const swipe = useRef<{ y: number; moved: boolean } | null>(null);

  const song = songs.find((s) => s.id === current);
  const gone = !song;
  useEffect(() => {
    if (gone) setOpen(false);
  }, [gone]);
  if (!song) return null;

  const onPointerDown = (e: PointerEvent) => {
    swipe.current = (e.target as HTMLElement).closest('.timeline') ? null : { y: e.clientY, moved: false };
  };
  const onPointerMove = (e: PointerEvent) => {
    const s = swipe.current;
    if (!s || s.moved || Math.abs(e.clientY - s.y) < 28) return;
    s.moved = true;
    if (e.clientY < s.y) setOpen(true);
  };

  const playButton = (big: boolean) => (
    <button
      className={`play ${big ? 'big' : ''}`}
      onClick={toggle}
      aria-label={t(playing ? 'pause' : 'play')}
      tabIndex={big === open ? 0 : -1}
    >
      {loading ? <span className="spinner" /> : <Icon name={playing ? 'pause' : 'play'} size={big ? 30 : 22} />}
    </button>
  );

  return (
    <section
      className={`player ${open ? 'open' : ''}`}
      style={{ '--tint': tintOf(song).join(' ') } as React.CSSProperties}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onClickCapture={(e) => {
        if (!swipe.current?.moved) return;
        swipe.current = null;
        e.stopPropagation();
      }}
    >
      <span className="player-light" />
      <div className="player-top">
        <button
          className="player-title"
          onClick={() => (open ? onLocate(song.id) : setOpen(true))}
          aria-label={`${song.title}. ${t(open ? 'showInLibrary' : 'expand')}`}
        >
          <Record spinning={playing} straight={open}><Cover song={song} /></Record>
          <span className="player-text">
            <Marquee text={song.title} active={playing} />
            <small>{song.artist || song.album}</small>
          </span>
        </button>
        <div className="player-side when-closed" inert={open}>
          <button className="mini" onClick={previous} aria-label={t('previous')}><Icon name="previous" size={20} /></button>
          {playButton(false)}
          <button className="mini" onClick={next} aria-label={t('next')}><Icon name="next" size={20} /></button>
        </div>
        <div className="player-side when-open" inert={!open}>
          <button
            className={`mini ${song.fav ? 'active' : ''}`}
            aria-pressed={song.fav}
            aria-label={t(song.fav ? 'removeFavorite' : 'addFavorite')}
            onClick={() => toggleFavorite(song).catch(reportError)}
          >
            <Icon name="heart" filled={song.fav} />
          </button>
          <button className="mini" onClick={() => onShare(song.id)} aria-label={t('share')}><Icon name="share" /></button>
          <button className="round" onClick={() => setOpen(false)} aria-label={t('collapse')}><Icon name="down" size={20} /></button>
        </div>
      </div>
      <div className="player-more" inert={!open}>
        <Timeline />
        <div className="controls">
          <button
            className={`mini repeat ${repeat !== 'off' ? 'active' : ''}`}
            onClick={cycleRepeat}
            aria-label={t(repeat === 'off' ? 'repeatOff' : repeat === 'all' ? 'repeatAll' : 'repeatOne')}
          >
            <Icon name="repeat" />
            {repeat === 'one' && <b>1</b>}
          </button>
          <button className="mini" onClick={previous} aria-label={t('previous')}><Icon name="previous" size={30} /></button>
          {playButton(true)}
          <button className="mini" onClick={next} aria-label={t('next')}><Icon name="next" size={30} /></button>
          <span className="mini" />
        </div>
      </div>
    </section>
  );
}

function Timeline() {
  const position = clock.use((s) => s.position);
  const duration = clock.use((s) => s.duration);
  const [drag, setDrag] = useState<number | null>(null);
  const shown = drag ?? Math.min(position, duration || position);
  const at = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * duration;
  };
  return (
    <div className="timeline">
      <div
        className={`track ${drag !== null ? 'dragging' : ''}`}
        role="slider"
        tabIndex={0}
        aria-label={t('position')}
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(shown)}
        aria-valuetext={`${formatTime(shown)} / ${formatTime(duration)}`}
        style={{ '--at': duration ? shown / duration : 0 } as React.CSSProperties}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDrag(at(e));
        }}
        onPointerMove={(e) => drag !== null && setDrag(at(e))}
        onPointerUp={(e) => {
          if (drag !== null) seek(at(e));
          setDrag(null);
        }}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') seek(Math.min(duration, position + 5));
          if (e.key === 'ArrowLeft') seek(Math.max(0, position - 5));
        }}
      />
      <div className="times">
        <span>{formatTime(shown)}</span>
        <span>{formatTime(duration)}</span>
      </div>
    </div>
  );
}
