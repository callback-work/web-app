import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { useRef } from 'react';
import { useSlidingHighlight } from './slide';

const box = { left: 0, top: 0, width: 100, height: 30 };
let frames: FrameRequestCallback[];
let now: number;
let resize: (() => void) | null = null;

function place(el: HTMLElement, b: typeof box) {
  Object.defineProperties(el, {
    offsetLeft: { configurable: true, get: () => b.left },
    offsetTop: { configurable: true, get: () => b.top },
    offsetWidth: { configurable: true, get: () => b.width },
    offsetHeight: { configurable: true, get: () => b.height },
  });
}

const ITEMS = ['a', 'b'];

function Nav({ current, items = ITEMS }: { current: string; items?: string[] }) {
  const nav = useRef<HTMLElement>(null);
  const hl = useRef<HTMLSpanElement>(null);
  useSlidingHighlight(nav, hl, '[aria-current="page"]', current);
  return (
    <nav ref={nav}>
      <span ref={hl} data-testid="hl" />
      {items.map((i) => (
        <a
          key={i}
          href={`#${i}`}
          data-id={i}
          ref={(el) => {
            if (el) {
              place(el, i === 'a' ? box : { left: 0, top: 50, width: 80, height: 30 });
            }
          }}
          aria-current={current === i ? 'page' : undefined}
        >
          {i}
        </a>
      ))}
    </nav>
  );
}

const run = (ms = 16) => {
  const list = frames;
  frames = [];
  now += ms;
  for (const f of list) {
    f(now);
  }
};
const settle = () => {
  for (let i = 0; i < 500 && frames.length > 0; i += 1) {
    run();
  }
};

beforeEach(() => {
  frames = [];
  now = 0;
  resize = null;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    frames.push(cb);
    return frames.length;
  });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: () => void) {
        resize = cb;
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  frames = [];
});

describe('useSlidingHighlight', () => {
  it('jumps to the current item on mount', () => {
    const { getByTestId } = render(<Nav current="a" />);
    const hl = getByTestId('hl');
    expect(hl.style.transform).toBe('translate(0.00px, 0.00px)');
    expect(hl.style.width).toBe('100px');
    expect(hl.style.height).toBe('30px');
    expect(hl.style.opacity).toBe('1');
    expect(frames).toHaveLength(0);
  });

  it('springs to a new item and settles exactly on it', () => {
    const { getByTestId, rerender } = render(<Nav current="a" />);
    rerender(<Nav current="b" />);
    const hl = getByTestId('hl');
    expect(frames).toHaveLength(1);
    run();
    const mid = hl.style.transform;
    expect(mid).not.toBe('translate(0.00px, 50.00px)');
    settle();
    expect(frames).toHaveLength(0);
    expect(hl.style.transform).toBe('translate(0.00px, 50.00px)');
    expect(hl.style.width).toBe('80px');
  });

  it('hides the highlight when nothing is current', () => {
    const { getByTestId, rerender } = render(<Nav current="a" />);
    rerender(<Nav current="none" />);
    expect(getByTestId('hl').style.opacity).toBe('0');
  });

  it('jumps without animation on resize', () => {
    const { getByTestId, rerender } = render(<Nav current="a" />);
    rerender(<Nav current="b" />);
    resize!();
    expect(getByTestId('hl').style.transform).toBe('translate(0.00px, 50.00px)');
  });

  it('jumps when reduced motion is on', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q.includes('reduce'),
      addEventListener() {},
      removeEventListener() {},
    }));
    const { getByTestId, rerender } = render(<Nav current="a" />);
    rerender(<Nav current="b" />);
    expect(frames).toHaveLength(0);
    expect(getByTestId('hl').style.transform).toBe('translate(0.00px, 50.00px)');
  });
});
