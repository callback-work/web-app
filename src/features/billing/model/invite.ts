import { createStore, useStore } from '@/shared/lib/store';

const code = () => Math.random().toString(36).slice(2, 8).toUpperCase();
export const inviteStore = createStore<{ code: string; joined: number }>(
  { code: code(), joined: 0 },
  'invite',
);
export const useInvite = () => useStore(inviteStore, (s) => s);

export const inviteLink = (c: string) =>
  `${window.location.origin}${window.location.pathname}#/welcome?ref=${c}`;
