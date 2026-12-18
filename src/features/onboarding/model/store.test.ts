import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';

const load = async () => {
  vi.resetModules();
  return import('./store');
};

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  window.location.hash = '';
});

describe('onboarding store', () => {
  it('starts without consent and with the extension tip shown', async () => {
    const { onboardingStore } = await load();
    expect(onboardingStore.get()).toStrictEqual({ consent: false, extTip: 'show' });
  });

  it('gives consent and asks for persistent storage', async () => {
    const persist = vi.fn<() => Promise<boolean>>(async () => true);
    Object.defineProperty(navigator, 'storage', { value: { persist }, configurable: true });
    const { giveConsent, useOnboarding } = await load();
    const { result } = renderHook(() => useOnboarding((s) => s.consent));
    act(() => giveConsent());
    expect(result.current).toBe(true);
    expect(persist).toHaveBeenCalledWith();
    Object.defineProperty(navigator, 'storage', { value: undefined, configurable: true });
    act(() => giveConsent());
  });

  it('dismisses the extension tip', async () => {
    const { dismissExtTip, onboardingStore } = await load();
    dismissExtTip();
    expect(onboardingStore.get().extTip).toBe('dismissed');
  });

  it('switches into the sample space and back', async () => {
    const { startSample, leaveSample, inSample } = await load();
    expect(inSample).toBe(false);
    startSample();
    expect(window.localStorage.getItem('callback:space')).toBe('sample');
    expect(window.location.hash).toBe('#/today');
    const again = await load();
    expect(again.inSample).toBe(true);
    again.leaveSample();
    expect(window.localStorage.getItem('callback:space')).toBeNull();
    expect(window.location.hash).toBe('#/start');
    leaveSample('#/welcome');
    expect(window.location.hash).toBe('#/welcome');
  });

  it('detects browsers with extension support', async () => {
    const { extensionSupported } = await load();
    const ua = vi.spyOn(navigator, 'userAgent', 'get');
    ua.mockReturnValue('Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/131.0 Safari/537.36');
    expect(extensionSupported()).toBe(true);
    ua.mockReturnValue('Mozilla/5.0 (Windows) Edg/131.0');
    expect(extensionSupported()).toBe(true);
    ua.mockReturnValue('Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36');
    expect(extensionSupported()).toBe(false);
    ua.mockReturnValue('Mozilla/5.0 (Macintosh) Version/18.0 Safari/605.1.15');
    expect(extensionSupported()).toBe(false);
  });
});
