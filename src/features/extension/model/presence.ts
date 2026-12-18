import { createStore, useStore } from '@/shared/lib/store';
import { useDemo } from '@/shared/lib/demo';

export type ExtFeature = 'vacancy' | 'resume' | 'mail' | 'insert' | 'marks' | 'sync' | 'notify';

interface Presence {
  seen: boolean;
  version?: string;
  features: ExtFeature[];
}

export const presenceStore = createStore<Presence>({ seen: false, features: [] });

export const markPresent = (version: string | undefined, features: ExtFeature[]) =>
  presenceStore.set(() => ({ seen: true, version, features }));

export function useExtension() {
  const real = useStore(presenceStore, (s) => s);
  const demo = useDemo((s) => s.extension);
  return {
    installed: real.seen || demo,
    version: real.version,
    has: (f: ExtFeature) => demo || real.features.includes(f),
  };
}
