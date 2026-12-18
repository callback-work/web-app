import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { setDemo } from '@/shared/lib/demo';
import { isPro, useIsPro, FREE_MAIL_LIMIT } from './plan';
import { inviteLink, inviteStore, useInvite } from './invite';

describe('plan', () => {
  it('follows the demo plan', () => {
    const { result } = renderHook(() => useIsPro());
    expect(isPro()).toBe(true);
    expect(result.current).toBe(true);
    act(() => setDemo({ plan: 'free' }));
    expect(isPro()).toBe(false);
    expect(result.current).toBe(false);
    expect(FREE_MAIL_LIMIT).toBe(10);
  });
});

describe('invite', () => {
  it('generates a short code and builds a link', () => {
    const { result } = renderHook(() => useInvite());
    expect(result.current.code).toMatch(/^[0-9A-Z]{1,6}$/);
    expect(result.current.joined).toBe(0);
    act(() => inviteStore.set({ code: 'ABC123', joined: 2 }));
    expect(result.current).toStrictEqual({ code: 'ABC123', joined: 2 });
    expect(inviteLink('ABC123')).toBe(
      `${window.location.origin}${window.location.pathname}#/welcome?ref=ABC123`,
    );
  });

  it('keeps a saved code across reloads', async () => {
    vi.resetModules();
    const storage = await import('@/shared/lib/storage');
    storage.fillStored(new Map([['invite', { code: 'SAVED1', joined: 3 }]]));
    const m = await import('./invite');
    expect(m.inviteStore.get()).toStrictEqual({ code: 'SAVED1', joined: 3 });
  });
});
