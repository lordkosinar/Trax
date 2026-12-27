import { useEffect, useRef, useState } from 'react';
import type { Track } from '../library';

export interface DragState {
  track: Track;
  x: number;
  y: number;
  folderId: string | null;
}

const HOLD_MS = 400;
const EDGE = 110;

/** Hold a song to lift it, drag it onto a folder, let go. A short tap stays a tap. */
export function useSongDrag(onDrop: (track: Track, folderId: string) => void) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const live = useRef<DragState | null>(null);
  const timer = useRef(0);
  const origin = useRef({ x: 0, y: 0 });
  const suppressClick = useRef(false);
  const drop = useRef(onDrop);
  drop.current = onDrop;

  const update = (state: DragState | null) => {
    live.current = state;
    setDrag(state);
  };

  useEffect(() => {
    let frame = 0;
    const folderAt = (x: number, y: number) =>
      document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-folder]')?.dataset.folder ?? null;
    const scrollAtEdge = () => {
      const s = live.current;
      if (!s) return (frame = 0);
      const speed = s.y < EDGE ? (s.y - EDGE) / 8 : s.y > innerHeight - EDGE ? (s.y - innerHeight + EDGE) / 8 : 0;
      if (speed) {
        scrollBy(0, speed);
        const folderId = folderAt(s.x, s.y);
        if (folderId !== s.folderId) update({ ...s, folderId });
      }
      frame = requestAnimationFrame(scrollAtEdge);
    };
    const move = (e: PointerEvent) => {
      if (!live.current) {
        if (Math.hypot(e.clientX - origin.current.x, e.clientY - origin.current.y) > 8) clearTimeout(timer.current);
        return;
      }
      update({ ...live.current, x: e.clientX, y: e.clientY, folderId: folderAt(e.clientX, e.clientY) });
      frame ||= requestAnimationFrame(scrollAtEdge);
    };
    const end = (e: PointerEvent) => {
      clearTimeout(timer.current);
      const s = live.current;
      if (!s) return;
      update(null);
      setTimeout(() => (suppressClick.current = false));
      if (e.type === 'pointerup' && s.folderId) drop.current(s.track, s.folderId);
    };
    // Without this the page would scroll under the lifted song.
    const holdPage = (e: TouchEvent) => live.current && e.cancelable && e.preventDefault();
    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
    addEventListener('touchmove', holdPage, { passive: false });
    return () => {
      clearTimeout(timer.current);
      cancelAnimationFrame(frame);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      removeEventListener('touchmove', holdPage);
    };
  }, []);

  const handlers = (track: Track) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      const { clientX: x, clientY: y } = e;
      origin.current = { x, y };
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        suppressClick.current = true;
        update({ track, x, y, folderId: null });
      }, HOLD_MS);
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (suppressClick.current) e.stopPropagation();
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  return { drag, handlers };
}
