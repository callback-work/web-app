import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

function fakeMedia(dark: boolean) {
  const listeners = new Set<() => void>();
  const m = {
    matches: dark,
    media: '',
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  };
  vi.stubGlobal('matchMedia', () => m);
  return {
    set: (v: boolean) => {
      m.matches = v;
      for (const l of listeners) {
        l();
      }
    },
  };
}

async function load(dark = false) {
  vi.resetModules();
  const media = fakeMedia(dark);
  return { media, ...(await import('./theme')) };
}

const root = document.documentElement;

beforeEach(() => {
  delete root.dataset.theme;
  root.className = '';
  root.style.colorScheme = '';
  document.head.innerHTML = '<meta name="theme-color" content="">';
});

describe('theme', () => {
  it('defaults to light and resolves choices', async () => {
    const { resolveTheme } = await load(true);
    expect(resolveTheme()).toBe('light');
    expect(resolveTheme('dark')).toBe('dark');
    expect(resolveTheme('system')).toBe('dark');
  });

  it('reads the saved choice from localStorage', async () => {
    window.localStorage.setItem('callback:theme', '"system"');
    const { resolveTheme } = await load(false);
    expect(resolveTheme()).toBe('light');
    const again = await load(true);
    expect(again.resolveTheme()).toBe('dark');
  });

  it('applies and stores the chosen theme', async () => {
    const { setTheme } = await load();
    setTheme('dark');
    expect(window.localStorage.getItem('callback:theme')).toBe('"dark"');
    expect(root.dataset.theme).toBe('dark');
    expect(root.classList.contains('dark')).toBe(true);
    expect(root.classList.contains('light')).toBe(false);
    expect(root.style.colorScheme).toBe('dark');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      '#0D0F14',
    );
    setTheme('light');
    expect(root.dataset.theme).toBe('light');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      '#F3F5F8',
    );
  });

  it('follows the system, other tabs and restores a tampered attribute after init', async () => {
    const { initTheme, setTheme, media } = await load(false);
    initTheme();
    initTheme();
    expect(root.dataset.theme).toBe('light');
    setTheme('system');
    media.set(true);
    expect(root.dataset.theme).toBe('dark');
    window.localStorage.setItem('callback:theme', '"light"');
    window.dispatchEvent(new StorageEvent('storage', { key: 'callback:theme' }));
    expect(root.dataset.theme).toBe('light');
    window.dispatchEvent(new StorageEvent('storage', { key: 'callback:other' }));
    media.set(false);
    root.dataset.theme = 'dark';
    await waitFor(() => expect(root.dataset.theme).toBe('light'));
  });

  it('useTheme re-renders on change', async () => {
    const { useTheme, setTheme } = await load(true);
    const { result } = renderHook(() => useTheme());
    expect(result.current).toMatchObject({ choice: 'light', resolved: 'light' });
    act(() => setTheme('system'));
    expect(result.current).toMatchObject({ choice: 'system', resolved: 'dark' });
    expect(result.current.setTheme).toBe(setTheme);
  });
});
