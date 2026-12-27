import type { CSSProperties } from 'react';
import type { Track } from '../library';
import type { RGB } from '../types';

const urls = new WeakMap<Blob, string>();
function coverUrl(blob: Blob) {
  let url = urls.get(blob);
  if (!url) urls.set(blob, (url = URL.createObjectURL(blob)));
  return url;
}

/** Colour pairs for songs without a cover; the title decides which one. */
const fallback: [RGB, RGB][] = [
  [[167, 139, 250], [219, 84, 142]],
  [[242, 193, 78], [214, 92, 60]],
  [[84, 190, 168], [44, 98, 140]],
  [[104, 150, 240], [112, 78, 196]],
  [[240, 138, 108], [168, 52, 96]],
  [[150, 196, 92], [36, 122, 112]],
];

function pairFor(title: string) {
  let hash = 0;
  for (const c of title) hash = (hash * 31 + c.codePointAt(0)!) >>> 0;
  return fallback[hash % fallback.length];
}

export const tintOf = (track: Track): RGB => track.tint ?? pairFor(track.title)[0];

export function Cover({ track, className = '' }: { track: Track; className?: string }) {
  if (track.cover) return <img className={`cover ${className}`} src={coverUrl(track.cover)} alt="" draggable={false} />;
  const [a, b] = pairFor(track.title);
  const style: CSSProperties = { background: `linear-gradient(140deg, rgb(${a}), rgb(${b}))` };
  return <div className={`cover ${className}`} style={style} />;
}
