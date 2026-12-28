import { expect, it, vi } from 'vitest';

vi.stubGlobal('Audio', class extends EventTarget {});
vi.stubGlobal('document', new EventTarget());
vi.stubGlobal('addEventListener', () => {});
vi.mock('../src/db', () => ({ db: async () => undefined }));
const { neighbour } = await import('../src/player');

const q = ['a', 'b', 'c'];
const all = () => true;

it('stops at the end without repeat and goes around with it', () => {
  expect(neighbour(q, 'a', 1, false, all)).toBe('b');
  expect(neighbour(q, 'c', 1, false, all)).toBeNull();
  expect(neighbour(q, 'c', 1, true, all)).toBe('a');
  expect(neighbour(q, 'a', -1, true, all)).toBe('c');
});

it('skips songs deleted since play was tapped', () => {
  expect(neighbour(q, 'a', 1, false, (k) => k !== 'b')).toBe('c');
  expect(neighbour(q, 'a', 1, false, (k) => k === 'a')).toBeNull();
});
