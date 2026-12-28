import {
  useImperativeHandle, useLayoutEffect, useRef, type PointerEvent, type ReactNode, type Ref,
} from 'react';
import { flushSync } from 'react-dom';

const EDGE = 28;
const PUSH = { duration: 420, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }; // the curve of iOS navigation
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export interface PagesHandle {
  back: () => void;
}

/**
 * The main page and at most one page above it, moving like in iOS: the upper page slides sideways and the main one
 * is uncovered under it. The page in use scrolls with the document. The main page keeps its place while covered.
 *
 * Both pages are see-through and share one background, so the main page is cut off where the upper one begins:
 * `under` is a window ending at that edge and `under-content` moves against it.
 */
export function Pages({ main, upper, onBack, swipe, inert, ref }: {
  main: ReactNode;
  upper: ReactNode | null;
  onBack: () => void;
  swipe: boolean;
  inert: boolean;
  ref: Ref<PagesHandle>;
}) {
  const under = useRef<HTMLDivElement>(null);
  const underContent = useRef<HTMLDivElement>(null);
  const over = useRef<HTMLDivElement>(null);
  const edge = useRef<HTMLDivElement>(null);
  const finger = useRef<{ x: number; y: number; moving: boolean; dx: number; at: number; speed: number } | null>(null);
  const busy = useRef(false);
  const suppressClick = useRef(false);

  const covered = upper !== null;
  const wasCovered = useRef(covered);
  const mainScroll = useRef(0);
  if (covered && !wasCovered.current) mainScroll.current = scrollY;

  /** Styles of every moving part; 0 is the upper page in place, 1 is gone. All are linear, so they stay together. */
  const parts = (progress: number): [HTMLElement | null, Record<string, string>][] => {
    const x = progress * 100;
    const rest = 100 - x;
    return [
      [over.current, { transform: `translateX(${x}%)` }],
      [under.current, { transform: `translateX(${-rest}%)` }],
      [underContent.current, { transform: `translateX(${rest * 0.7}%)`, opacity: `${0.45 + 0.55 * progress}` }],
      [edge.current, { transform: `translateX(calc(${x}vw - 24px))`, opacity: `${1 - progress}` }],
    ];
  };
  const place = (progress: number) => {
    for (const [element, style] of parts(progress)) if (element) Object.assign(element.style, style);
  };
  const glide = async (from: number, to: number, timing: { duration: number; easing: string }) => {
    busy.current = true;
    const end = parts(to);
    const moves = parts(from).flatMap(([element, style], i) =>
      element ? [element.animate([style, end[i][1]], { ...timing, duration: calm.matches ? 0 : timing.duration })] : [],
    );
    place(to);
    await Promise.allSettled(moves.map((m) => m.finished));
    busy.current = false;
    if (to === 0) over.current?.removeAttribute('style');
  };

  useLayoutEffect(() => {
    if (covered === wasCovered.current) return;
    wasCovered.current = covered;
    if (covered) {
      scrollTo(0, 0);
      void glide(1, 0, PUSH);
    } else {
      for (const element of [under.current, underContent.current]) element?.removeAttribute('style');
      scrollTo(0, mainScroll.current);
    }
  });

  const leave = async (from: number, timing = PUSH) => {
    await glide(from, 1, timing);
    flushSync(onBack);
  };
  useImperativeHandle(ref, () => ({ back: () => void (busy.current || leave(0)) }));

  const move = (e: PointerEvent) => {
    const f = finger.current;
    if (!f) return;
    const dy = Math.abs(e.clientY - f.y);
    if (!f.moving) {
      const dx = e.clientX - f.x;
      if (Math.max(Math.abs(dx), dy) < 8) return;
      if (dx < dy) return void (finger.current = null);
      // Start from here, so the page does not jump by the distance that decided it.
      Object.assign(f, { moving: true, x: e.clientX, at: e.timeStamp });
    }
    const dx = Math.max(0, e.clientX - f.x);
    const time = e.timeStamp - f.at;
    if (time > 0) f.speed = f.speed * 0.4 + ((dx - f.dx) / time) * 0.6;
    f.dx = dx;
    f.at = e.timeStamp;
    place(dx / innerWidth);
  };

  const end = (e: PointerEvent) => {
    const f = finger.current;
    finger.current = null;
    if (!f?.moving) return;
    suppressClick.current = true;
    setTimeout(() => (suppressClick.current = false));
    const speed = e.timeStamp - f.at > 80 ? 0 : f.speed; // the finger stopped before letting go
    const progress = f.dx / innerWidth;
    const goes = e.type === 'pointerup' && speed > -0.2 && (speed > 0.3 || progress > 0.4);
    const distance = (goes ? 1 - progress : progress) * innerWidth;
    const duration = Math.min(380, Math.max(160, (distance / Math.max(Math.abs(speed), 0.6)) * 1.6));
    const timing = { duration, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' };
    if (goes) void leave(progress, timing);
    else void glide(progress, 0, timing);
  };

  return (
    <div
      className="pages"
      inert={inert}
      onPointerDown={(e) => {
        const starts = swipe && covered && !busy.current && e.isPrimary && e.clientX < EDGE;
        finger.current = starts ? { x: e.clientX, y: e.clientY, moving: false, dx: 0, at: e.timeStamp, speed: 0 } : null;
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onClickCapture={(e) => (suppressClick.current || busy.current) && e.stopPropagation()}
    >
      <div className={covered ? 'under' : undefined} ref={under} inert={covered}>
        <div ref={underContent}>
          <div style={covered ? { marginTop: -mainScroll.current } : undefined}>{main}</div>
        </div>
      </div>
      {covered && (
        <>
          <div className="page-edge" ref={edge} />
          <div className="over" ref={over}>{upper}</div>
        </>
      )}
    </div>
  );
}
