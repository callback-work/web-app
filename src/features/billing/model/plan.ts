import { demoStore, useDemo } from '@/shared/lib/demo';

export const useIsPro = () => useDemo((s) => s.plan === 'pro');
export const isPro = () => demoStore.get().plan === 'pro';

export const FREE_MAIL_LIMIT = 10;

export type ProFeature =
  | 'prep'
  | 'week'
  | 'hh'
  | 'models'
  | 'gaps'
  | 'test'
  | 'memory'
  | 'targets'
  | 'offer'
  | 'relocate';
