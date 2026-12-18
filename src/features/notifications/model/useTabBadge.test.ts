import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useTabBadge } from './useTabBadge';

const drawn: string[] = [];

beforeEach(() => {
  drawn.length = 0;
  document.head.innerHTML = '<link rel="icon" href="https://app.test/favicon.svg">';
  vi.stubGlobal(
    'Image',
    class {
      listeners = new Map<string, () => void>();
      addEventListener(type: string, listener: () => void) {
        this.listeners.set(type, listener);
      }
      #src = '';
      get src() {
        return this.#src;
      }
      set src(v: string) {
        this.#src = v;
        drawn.push(v);
        queueMicrotask(() => this.listeners.get('load')?.());
      }
    },
  );
  const ctx = {
    drawImage: vi.fn<() => void>(),
    beginPath: vi.fn<() => void>(),
    arc: vi.fn<() => void>(),
    fill: vi.fn<() => void>(),
    fillStyle: '',
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;badge');
});

const link = () => document.querySelector<HTMLLinkElement>('link[rel="icon"]')!;
const flush = async () =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

describe('useTabBadge', () => {
  it('keeps the base icon without a count', async () => {
    renderHook(() => useTabBadge(0));
    await flush();
    expect(link().href).toBe('https://app.test/favicon.svg');
    expect(link().dataset.base).toBe('https://app.test/favicon.svg');
    expect(drawn).toStrictEqual([]);
  });

  it('draws a badge for a count and restores the icon at zero', async () => {
    const { rerender } = renderHook(({ n }) => useTabBadge(n), { initialProps: { n: 2 } });
    await flush();
    expect(drawn).toStrictEqual(['https://app.test/favicon.svg']);
    expect(link().href).toBe('data:image/png;badge');
    rerender({ n: 3 });
    await flush();
    expect(drawn).toStrictEqual(['https://app.test/favicon.svg', 'https://app.test/favicon.svg']);
    rerender({ n: 0 });
    await flush();
    expect(link().href).toBe('https://app.test/favicon.svg');
  });

  it('skips drawing without a canvas context', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    renderHook(() => useTabBadge(1));
    await flush();
    expect(link().href).toBe('https://app.test/favicon.svg');
  });

  it('does nothing without an icon link', () => {
    document.head.innerHTML = '';
    expect(() => renderHook(() => useTabBadge(5))).not.toThrow();
  });
});
