import { createStore, useStore } from '@/shared/lib/store';
import { currentSpace, setSpace } from '@/shared/lib/idb';

export interface OnboardingState {
  consent: boolean;
  extTip: 'show' | 'dismissed';
}
export const onboardingStore = createStore<OnboardingState>(
  { consent: false, extTip: 'show' },
  'onboarding',
);
export const useOnboarding = <S>(select: (s: OnboardingState) => S) =>
  useStore(onboardingStore, select);
const set = (p: Partial<OnboardingState>) => onboardingStore.set((s) => ({ ...s, ...p }));

export const giveConsent = () => {
  set({ consent: true });
  void navigator.storage?.persist?.();
};
export const dismissExtTip = () => set({ extTip: 'dismissed' });
export const inSample = currentSpace() === 'sample';
const reloadAt = (hash: string) => {
  window.location.hash = hash;
  window.location.reload();
};
export const startSample = () => {
  setSpace('sample');
  reloadAt('#/today');
};
export const leaveSample = (to = '#/start') => {
  setSpace('own');
  reloadAt(to);
};
export const extensionSupported = () =>
  typeof navigator !== 'undefined' &&
  /Chrome|Chromium|Edg|YaBrowser/.test(navigator.userAgent) &&
  !navigator.userAgent.includes('Mobile');
