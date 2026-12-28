import { useRef, type PointerEvent, type ReactNode } from 'react';

const EDGE = 28;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** A swipe from the left edge goes one step back. The page follows the finger, and returns if let go too early. */
export function BackSwipe({ onBack, children }: { onBack: (() => void) | null; children: ReactNode }) {
  const shell = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ x: number; y: number; at: number; dx: number; moving: boolean } | null>(null);
  const suppressClick = useRef(false);

  const page = () => shell.current!.querySelector<HTMLElement>('.app')!;
  const place = (dx: number) => {
    page().style.translate = dx ? `${dx}px 0` : '';
    page().style.opacity = dx ? String(1 - (dx / innerWidth) * 0.6) : '';
  };
  const slide = (from: Keyframe, to: Keyframe, duration: number) =>
    page().animate([from, to], { duration: calm.matches ? 0 : duration, easing: 'ease-out' }).finished;

  const move = (e: PointerEvent) => {
    const s = swipe.current;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = Math.abs(e.clientY - s.y);
    if (!s.moving) {
      if (Math.max(Math.abs(dx), dy) < 10) return;
      if (dx < dy) return void (swipe.current = null);
      s.moving = true;
    }
    s.dx = Math.max(0, dx);
    place(s.dx);
  };

  const end = async (e: PointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s?.moving) return;
    suppressClick.current = true;
    setTimeout(() => (suppressClick.current = false));
    const here = { translate: `${s.dx}px 0`, opacity: 1 - (s.dx / innerWidth) * 0.6 };
    const fast = s.dx / (e.timeStamp - s.at) > 0.45;
    if (e.type === 'pointerup' && onBack && (s.dx > innerWidth * 0.32 || (fast && s.dx > 30))) {
      await slide(here, { translate: '100vw 0', opacity: 0.4 }, 150);
      place(0);
      onBack();
      await slide({ translate: '-22vw 0', opacity: 0 }, { translate: '0 0', opacity: 1 }, 220);
    } else {
      place(0);
      await slide(here, { translate: '0 0', opacity: 1 }, 180);
    }
  };

  return (
    <div
      className="shell"
      ref={shell}
      onPointerDown={(e) => {
        const fromEdge = onBack && e.isPrimary && e.clientX < EDGE && !(e.target as HTMLElement).closest('.player');
        swipe.current = fromEdge ? { x: e.clientX, y: e.clientY, at: e.timeStamp, dx: 0, moving: false } : null;
      }}
      onPointerMove={move}
      onPointerUp={(e) => void end(e)}
      onPointerCancel={(e) => void end(e)}
      onClickCapture={(e) => suppressClick.current && e.stopPropagation()}
    >
      {children}
    </div>
  );
}
