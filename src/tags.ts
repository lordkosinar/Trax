import type { RGB, Tags } from './types';

const AUDIO = /\.(mp3|m4a|aac|wav|wave|aif|aiff|flac|ogg|oga|opus|mp4|caf)$/i;

export const isAudioName = (name: string) => AUDIO.test(name);
export const stripExtension = (name: string) => name.replace(AUDIO, '');

const MIME: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
  wave: 'audio/wav',
  aif: 'audio/aiff',
  aiff: 'audio/aiff',
  flac: 'audio/flac',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg',
  caf: 'audio/x-caf',
};

/** Files can arrive with a missing or generic type, which Safari refuses to play. */
export function withAudioType(blob: Blob, name: string): Blob {
  const mime = MIME[name.split('.').pop()?.toLowerCase() ?? ''];
  return mime && blob.type !== mime ? blob.slice(0, blob.size, mime) : blob;
}

export async function readTags(blob: Blob, fileName: string): Promise<Tags> {
  const tags: Tags = { title: stripExtension(fileName), artist: '', album: '', duration: 0 };
  try {
    const { parseBlob } = await import('music-metadata');
    const { common, format } = await parseBlob(blob, { duration: true });
    tags.title = common.title?.trim() || tags.title;
    tags.artist = common.artist?.trim() ?? '';
    tags.album = common.album?.trim() ?? '';
    tags.duration = format.duration ?? 0;
    tags.track = common.trackNumber;
    tags.disc = common.discNumber;
    const picture = common.picture?.[0];
    if (picture) {
      Object.assign(tags, await prepareCover(new Blob([new Uint8Array(picture.data)])));
    }
  } catch (error) {
    // The song may still play fine; it just keeps its file name.
    console.warn('Could not read tags of', fileName, error);
  }
  return tags;
}

/** Tags often lie about the picture format, so the first bytes decide. */
export function imageType(bytes: Uint8Array): string | null {
  const text = String.fromCharCode(...bytes.subarray(0, 12));
  if (text.startsWith('\xff\xd8')) return 'image/jpeg';
  if (text.startsWith('\x89PNG')) return 'image/png';
  if (text.startsWith('GIF8')) return 'image/gif';
  if (text.startsWith('BM')) return 'image/bmp';
  if (text.startsWith('RIFF') && text.endsWith('WEBP')) return 'image/webp';
  if (text.slice(4, 8) === 'ftyp') return 'image/heic';
  return null;
}

async function decode(image: Blob): Promise<HTMLImageElement> {
  const element = new Image();
  const url = URL.createObjectURL(image);
  try {
    element.src = url;
    await element.decode();
    return element;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Square, small version of a cover and its main colour. Empty if it is not a readable picture. */
export async function prepareCover(source: Blob): Promise<{ cover?: Blob; tint?: RGB }> {
  try {
    const type = imageType(new Uint8Array(await source.slice(0, 12).arrayBuffer()));
    if (!type) return {};
    const image = await decode(source.slice(0, source.size, type));
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const sx = (image.naturalWidth - side) / 2;
    const sy = (image.naturalHeight - side) / 2;
    const draw = (size: number) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(image, sx, sy, side, side, 0, 0, size, size);
      return { canvas, ctx };
    };
    const { canvas } = draw(Math.min(512, side));
    const cover = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.86));
    const tint = dominant(draw(24).ctx.getImageData(0, 0, 24, 24).data);
    return cover ? { cover, tint } : {};
  } catch (error) {
    console.warn('Could not read a cover', error);
    return {};
  }
}

/** Average colour in which vivid pixels count more than grey ones. */
export function dominant(pixels: ArrayLike<number>): RGB {
  let r = 0, g = 0, b = 0, total = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const max = Math.max(pixels[i], pixels[i + 1], pixels[i + 2]);
    const min = Math.min(pixels[i], pixels[i + 1], pixels[i + 2]);
    const weight = 1 + (max - min) / 8;
    r += pixels[i] * weight;
    g += pixels[i + 1] * weight;
    b += pixels[i + 2] * weight;
    total += weight;
  }
  return [Math.round(r / total), Math.round(g / total), Math.round(b / total)];
}
