import { useSyncExternalStore } from 'react';

export function createStore<T extends object>(initial: T) {
  let state = initial;
  const listeners = new Set<() => void>();
  const subscribe = (fn: () => void) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  };
  return {
    get: () => state,
    subscribe,
    set(patch: Partial<T>) {
      state = { ...state, ...patch };
      listeners.forEach((fn) => fn());
    },
    /** The selector must return a value from the state itself, not a new object. */
    use: <R>(select: (s: T) => R): R => useSyncExternalStore(subscribe, () => select(state)),
  };
}
