import { createStore, useStore } from '@/shared/lib/store';
import { useDemo } from '@/shared/lib/demo';

/** What an extension can do. It says so itself when it greets the page: older ones simply say less. */
export type ExtFeature = 'vacancy' | 'resume' | 'mail' | 'insert' | 'marks' | 'sync' | 'notify';

interface Presence { seen: boolean; version?: string; features: ExtFeature[] }

/** Not kept anywhere: the extension greets every page load, and an extension removed since stops greeting. */
export const presenceStore = createStore<Presence>({ seen: false, features: [] });

export const markPresent = (version: string | undefined, features: ExtFeature[]) => presenceStore.set(() => ({ seen: true, version, features }));

/**
 * Whether the extension is here and what it can do. The Demo panel's switch shows the screens of features still
 * to come, so there it can do everything.
 */
export function useExtension() {
  const real = useStore(presenceStore, (s) => s);
  const demo = useDemo((s) => s.extension);
  return { installed: real.seen || demo, version: real.version, has: (f: ExtFeature) => demo || real.features.includes(f) };
}
