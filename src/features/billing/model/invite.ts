import { createStore, useStore } from '@/shared/lib/store';

/**
 * F-52: an invitation link with the user's code. Both get a month of Pro once the friend finishes a first adaptation.
 * The code is local until there is a license server to check it; the bonus terms are a demo.
 */
const code = () => Math.random().toString(36).slice(2, 8).toUpperCase();
export const inviteStore = createStore<{ code: string; joined: number }>({ code: code(), joined: 0 }, 'invite');
export const useInvite = () => useStore(inviteStore, (s) => s);

/** A link that works in this build too: the landing page reads `ref`. */
export const inviteLink = (c: string) => `${window.location.origin}${window.location.pathname}#/welcome?ref=${c}`;
