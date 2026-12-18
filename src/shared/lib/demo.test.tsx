import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';

const load = async () => {
  vi.resetModules();
  const storage = await import('./storage');
  const demo = await import('./demo');
  return { ...storage, ...demo };
};

describe('demo store', () => {
  it('starts with defaults', async () => {
    const m = await load();
    expect(m.demoStore.get()).toStrictEqual(m.DEMO_DEFAULTS);
    expect(m.DEMO_DEFAULTS).toStrictEqual({
      screen: 'normal',
      plan: 'pro',
      extension: false,
      newVersion: false,
    });
  });

  it('patches state and persists it in dev', async () => {
    const m = await load();
    m.setDemo({ screen: 'empty' });
    m.setDemo({ plan: 'free' });
    expect(m.demoStore.get()).toStrictEqual({ ...m.DEMO_DEFAULTS, screen: 'empty', plan: 'free' });
    expect(m.readStored('demo', null)).toMatchObject({ screen: 'empty', plan: 'free' });
  });

  it('restores saved state on start', async () => {
    vi.resetModules();
    const storage = await import('./storage');
    storage.fillStored(new Map([['demo', { plan: 'free' }]]));
    const demo = await import('./demo');
    expect(demo.demoStore.get()).toStrictEqual({ ...demo.DEMO_DEFAULTS, plan: 'free' });
  });

  it('useDemo selects and rerenders', async () => {
    const m = await load();
    function View() {
      const screenState = m.useDemo((s) => s.screen);
      const all = m.useDemo();
      return (
        <span>
          {screenState}/{all.plan}
        </span>
      );
    }
    render(<View />);
    expect(screen.getByText('normal/pro')).toBeInTheDocument();
    act(() => m.setDemo({ screen: 'error', plan: 'free' }));
    expect(screen.getByText('error/free')).toBeInTheDocument();
  });
});
