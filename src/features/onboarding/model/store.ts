import { createStore, useStore } from '@/shared/lib/store';
import { currentSpace, setSpace } from '@/shared/lib/idb';

export interface OnboardingState { consent: boolean; extTip: 'show' | 'dismissed' }
export const onboardingStore = createStore<OnboardingState>({ consent: false, extTip: 'show' }, 'onboarding');
export const useOnboarding = <S,>(select: (s: OnboardingState) => S) => useStore(onboardingStore, select);
const set = (p: Partial<OnboardingState>) => onboardingStore.set((s) => ({ ...s, ...p }));

export const giveConsent = () => {
  set({ consent: true });
  // The user's own data starts now: ask the browser not to evict it when space runs low.
  void navigator.storage?.persist?.();
};
export const dismissExtTip = () => set({ extTip: 'dismissed' });
/**
 * O-03: the example is a separate database filled with made-up data (see app/data.ts), so opening it and leaving it
 * never touches the user's own data. Switching reloads the page: every store reads its space on start.
 * Looking at the example is not consent: it is asked before the first own data.
 */
export const inSample = currentSpace() === 'sample';
const reloadAt = (hash: string) => { window.location.hash = hash; window.location.reload(); };
export const startSample = () => { setSpace('sample'); reloadAt('#/today'); };
/** Back to the user's own data. The example's database is deleted on the next start, from the own space. */
export const leaveSample = (to = '#/start') => { setSpace('own'); reloadAt(to); };
/** Chromium browsers can install the extension. Safari and Firefox cannot. */
export const extensionSupported = () => typeof navigator !== 'undefined' && /Chrome|Chromium|Edg|YaBrowser/.test(navigator.userAgent) && !/Mobile/.test(navigator.userAgent);
