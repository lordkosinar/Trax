import { useState } from 'react';
import type { RGB, Song } from '../types';

const urls = new WeakMap<Blob, string>();
function coverUrl(blob: Blob) {
  let url = urls.get(blob);
  if (!url) urls.set(blob, (url = URL.createObjectURL(blob)));
  return url;
}

const NO_COVER = './no-cover.png';
export const tintOf = (song: Song): RGB => song.tint ?? [128, 128, 138];

export const Cover = ({ song }: { song: Song }) => <Picture cover={song.cover} />;

export function FolderCover({ covers }: { covers: Blob[] }) {
  if (covers.length === 1) return <Picture cover={covers[0]} />;
  return <span className="cover mosaic">{covers.map((c, i) => <Picture key={i} cover={c} />)}</span>;
}

function Picture({ cover }: { cover?: Blob }) {
  const [broken, setBroken] = useState<Blob | null>(null);
  const [, reload] = useState(0);
  // Safari sometimes loses a picture that came from storage; a fresh copy in memory brings it back.
  const repair = async () => {
    if (!cover || broken === cover) return;
    setBroken(cover);
    const copy = new Blob([await cover.arrayBuffer()], { type: cover.type });
    urls.set(cover, URL.createObjectURL(copy));
    reload((n) => n + 1);
  };
  return (
    <img
      className="cover"
      src={cover ? coverUrl(cover) : NO_COVER}
      onError={() => void repair().catch(() => {})}
      alt=""
      draggable={false}
    />
  );
}
