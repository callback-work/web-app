import { useSyncExternalStore } from 'react';
import { onStoredChange, readStored, writeStored } from './storage';

export interface Store<T> {
  get: () => T;
  set: (next: T | ((prev: T) => T)) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createStore<T>(initial: T, persistKey?: string): Store<T> {
  let state = persistKey ? { ...initial, ...readStored<Partial<T>>(persistKey, {}) } : initial;
  const listeners = new Set<() => void>();
  if (persistKey) {
    onStoredChange(persistKey, (v) => {
      state = { ...initial, ...(v as Partial<T> | undefined) };
      for (const l of listeners) {
        l();
      }
    });
  }
  return {
    get: () => state,
    set(next) {
      state = typeof next === 'function' ? (next as (p: T) => T)(state) : next;
      if (persistKey) {
        writeStored(persistKey, state);
      }
      for (const l of listeners) {
        l();
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function useStore<T, S = T>(
  store: Store<T>,
  select: (s: T) => S = (s) => s as unknown as S,
): S {
  return useSyncExternalStore(
    store.subscribe,
    () => select(store.get()),
    () => select(store.get()),
  );
}
