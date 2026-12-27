import { useEffect, useRef, type ReactNode } from 'react';

const TURN_MS = 9000;

/** Turns like a record while music plays, holds still when paused and straightens up when the player opens. */
export function Record({ spinning, straight, children }: {
  spinning: boolean;
  straight: boolean;
  children: ReactNode;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const turning = useRef<Animation | null>(null);

  useEffect(() => {
    const element = box.current!;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (straight) {
      const turn = turning.current;
      if (!turn) return;
      const angle = ((Number(turn.currentTime ?? 0) % TURN_MS) / TURN_MS) * 360;
      turn.cancel();
      turning.current = null;
      // The shorter way back to upright.
      element.animate({ rotate: [`${angle}deg`, angle > 180 ? '360deg' : '0deg'] }, { duration: 380, easing: 'ease-out' });
    } else if (spinning) {
      turning.current ??= element.animate({ rotate: ['0deg', '360deg'] }, { duration: TURN_MS, iterations: Infinity });
      turning.current.play();
    } else {
      turning.current?.pause();
    }
  }, [spinning, straight]);

  useEffect(() => () => {
    turning.current?.cancel();
    turning.current = null;
  }, []);

  return <span className="record" ref={box}>{children}</span>;
}
