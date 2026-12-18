import { describe, expect, it, vi } from 'vitest';
import { render, screen, act } from '@testing-library/react';

const bundles = [
  { ns: 'common', ru: { hi: 'Привет', only: 'Только ру' }, en: { hi: 'Hello' } },
  { ns: 'demo', ru: { title: 'Демо' }, en: { title: 'Demo' } },
];

const load = async () => {
  vi.resetModules();
  const storage = await import('@/shared/lib/storage');
  const m = await import('./index');
  return { storage, ...m };
};

describe('initI18n', () => {
  it('defaults to russian and sets the document language', async () => {
    const m = await load();
    const i = m.initI18n(bundles);
    expect(i.language).toBe('ru');
    expect(document.documentElement.lang).toBe('ru');
    expect(i.t('hi')).toBe('Привет');
    expect(i.t('demo:title')).toBe('Демо');
    expect(m.LOCALES).toStrictEqual(['ru', 'en']);
  });

  it('uses the saved locale and falls back to russian for missing keys', async () => {
    localStorage.setItem('callback:locale', '"en"');
    const m = await load();
    const i = m.initI18n(bundles);
    expect(i.language).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(i.t('hi')).toBe('Hello');
    expect(i.t('only')).toBe('Только ру');
  });

  it('ignores an unknown saved locale', async () => {
    localStorage.setItem('callback:locale', '"de"');
    const m = await load();
    expect(m.initI18n(bundles).language).toBe('ru');
  });
});

describe('setLocale and useT', () => {
  it('saves the locale on the device and rerenders', async () => {
    const m = await load();
    m.initI18n(bundles);
    function View() {
      const { t } = m.useT('demo');
      return (
        <span>
          {t('title')} {t('common:hi')}
        </span>
      );
    }
    render(<View />);
    expect(screen.getByText('Демо Привет')).toBeInTheDocument();
    await act(async () => {
      m.setLocale('en');
    });
    expect(screen.getByText('Demo Hello')).toBeInTheDocument();
    expect(localStorage.getItem('callback:locale')).toBe('"en"');
    expect(m.storage.readStored('locale', 'ru')).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });
});
