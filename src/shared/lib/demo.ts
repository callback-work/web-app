import { createStore, useStore } from './store';

/**
 * Development controls: the Demo panel switches screen states (empty, loading, error, offline) and things
 * Callback can't know yet without its integrations. In a production build nothing sets them and the defaults hold.
 */
export type ScreenState = 'normal' | 'empty' | 'loading' | 'error' | 'offline';
export type Plan = 'free' | 'pro';

export interface DemoState {
  screen: ScreenState;
  /** There is no billing yet, so everything is open. */
  plan: Plan;
  /** Detection comes with the extension; until then it is not installed. */
  extension: boolean;
  newVersion: boolean;
}

export const DEMO_DEFAULTS: DemoState = {
  screen: 'normal',
  plan: 'pro',
  extension: false,
  newVersion: false,
};

export const demoStore = createStore<DemoState>(DEMO_DEFAULTS, import.meta.env.DEV ? 'demo' : undefined);

export const useDemo = <S = DemoState>(select?: (s: DemoState) => S) =>
  useStore(demoStore, select ?? ((s) => s as unknown as S));

export const setDemo = (patch: Partial<DemoState>) => demoStore.set((s) => ({ ...s, ...patch }));
