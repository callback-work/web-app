import { createStore, useStore } from './store';

export type ScreenState = 'normal' | 'empty' | 'loading' | 'error' | 'offline';
export type Plan = 'free' | 'pro';

export interface DemoState {
  screen: ScreenState;
  plan: Plan;
  extension: boolean;
  newVersion: boolean;
}

export const DEMO_DEFAULTS: DemoState = {
  screen: 'normal',
  plan: 'pro',
  extension: false,
  newVersion: false,
};

export const demoStore = createStore<DemoState>(
  DEMO_DEFAULTS,
  import.meta.env.DEV ? 'demo' : undefined,
);

export const useDemo = <S = DemoState>(select?: (s: DemoState) => S) =>
  useStore(demoStore, select ?? ((s) => s as unknown as S));

export const setDemo = (patch: Partial<DemoState>) => demoStore.set((s) => ({ ...s, ...patch }));
