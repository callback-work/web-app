import { demoStore, useDemo } from '@/shared/lib/demo';

/** One place that answers «is this Pro?». The plan lives in the demo store until there is a license server. */
export const useIsPro = () => useDemo((s) => s.plan === 'pro');
export const isPro = () => demoStore.get().plan === 'pro';

/** F-05: on the free plan mail statuses are updated for this many active applications. */
export const FREE_MAIL_LIMIT = 10;

/** Pro features that exist in the app. The texts of the lock card are keyed by these. */
export type ProFeature = 'prep' | 'week' | 'hh' | 'models' | 'gaps' | 'test' | 'memory' | 'targets' | 'offer' | 'relocate';
