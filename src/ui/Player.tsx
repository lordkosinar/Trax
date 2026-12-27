import { useRef, useState, type PointerEvent } from 'react';
import { providerName } from '../cloud';
import { formatTime, t } from '../i18n';
import { findTrack, library, toggleFavorite } from '../library';
import { clock, cycleRepeat, next, player, previous, seek, toggle } from '../player';
import type { TrackKey } from '../types';
import { Cover, tintOf } from './Cover';
import { reportError } from './feedback';
import { Icon } from './icons';

export function Player({ onShare }: { onShare: (key: TrackKey) => void }) {
  const current = player.use((s) => s.current);
  const playing = player.use((s) => s.playing);
  const loading = player.use((s) => s.loading);
  const repeat = player.use((s) => s.repeat);
  library.use((s) => s.songs);
  library.use((s) => s.cloud);
  // Opens and closes only by the person's own tap or swipe, never because the song changed.
  const [open, setOpen] = useState(false);
  const swipe = useRef<{ y: number; moved: boolean } | null>(null);

  const track = current ? findTrack(current) : undefined;
  if (!track) return null;

  const onPointerDown = (e: PointerEvent) => {
    swipe.current = (e.target as HTMLElement).closest('.timeline') ? null : { y: e.clientY, moved: false };
  };
  const onPointerMove = (e: PointerEvent) => {
    const s = swipe.current;
    if (!s || s.moved || Math.abs(e.clientY - s.y) < 28) return;
    s.moved = true;
    setOpen(e.clientY < s.y);
  };

  const playButton = (big: boolean) => (
    <button
      className={big ? 'play-big' : 'mini'}
      onClick={toggle}
      aria-label={t(playing ? 'pause' : 'play')}
      tabIndex={big === open ? 0 : -1}
    >
      {loading ? <span className="spinner" /> : <Icon name={playing ? 'pause' : 'play'} size={big ? 30 : 24} />}
    </button>
  );

  return (
    <section
      className={`player glass ${open ? 'open' : ''}`}
      style={{ '--tint': tintOf(track).join(' ') } as React.CSSProperties}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onClickCapture={(e) => {
        if (!swipe.current?.moved) return;
        swipe.current = null;
        e.stopPropagation();
      }}
    >
      <div className="player-top">
        <button
          className="player-title"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={`${track.title}. ${t(open ? 'collapse' : 'expand')}`}
        >
          <Cover track={track} />
          <span className="player-text">
            <strong>{track.title}</strong>
            <small>{track.artist || (track.item ? providerName[track.item.provider] : t('local'))}</small>
          </span>
        </button>
        <div className="player-side when-closed" inert={open}>
          <button className="mini" onClick={previous} aria-label={t('previous')}><Icon name="previous" size={20} /></button>
          {playButton(false)}
          <button className="mini" onClick={next} aria-label={t('next')}><Icon name="next" size={20} /></button>
        </div>
        <div className="player-side when-open" inert={!open}>
          <button
            className={`mini ${track.fav ? 'active' : ''}`}
            aria-pressed={track.fav}
            aria-label={t(track.fav ? 'removeFavorite' : 'addFavorite')}
            onClick={() => toggleFavorite(track.key).catch(reportError)}
          >
            <Icon name="heart" filled={track.fav} />
          </button>
          <button className="mini" onClick={() => onShare(track.key)} aria-label={t('share')}><Icon name="share" /></button>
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
