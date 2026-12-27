import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

/** One line of text. If it does not fit, it slides to its end and back so all of it can be read. */
export function Marquee({ text }: { text: string }) {
  const box = useRef<HTMLElement>(null);
  const [hidden, setHidden] = useState(0);
  useLayoutEffect(() => {
    const element = box.current!;
    const measure = () => {
      const missing = element.firstElementChild!.getBoundingClientRect().width - element.clientWidth;
      setHidden(missing > 1 ? Math.ceil(missing) : 0);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [text]);
  return (
    <strong
      ref={box}
      className={`marquee ${hidden ? 'moving' : ''}`}
      // Same reading speed for every length, plus a pause at both ends.
      style={{ '--hidden': `${-hidden}px`, '--time': `${4 + hidden / 22}s` } as CSSProperties}
    >
      <span>{text}</span>
    </strong>
  );
}
