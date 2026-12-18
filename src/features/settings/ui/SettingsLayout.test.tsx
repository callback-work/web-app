import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { screen, waitFor, within } from '@testing-library/react';
import i18next from 'i18next';
import { renderApp } from '@/test/app';

async function boot(path: string) {
  vi.resetModules();
  return renderApp(path);
}

const root = document.documentElement;
const matches = Element.prototype.matches;
const toggle = (el: HTMLElement, open: boolean) => {
  if (Object.hasOwn(el.dataset, 'popoverOpen') === open) {
    return;
  }
  el.toggleAttribute('data-popover-open', open);
  el.dispatchEvent(
    new Toggle('toggle', {
      oldState: open ? 'closed' : 'open',
      newState: open ? 'open' : 'closed',
    }),
  );
};

class Toggle extends Event {
  oldState: string;
  newState: string;
  constructor(type: string, init: { oldState: string; newState: string }) {
    super(type);
    this.oldState = init.oldState;
    this.newState = init.newState;
  }
}

function popovers() {
  vi.stubGlobal('ToggleEvent', Toggle);
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, sel: string) {
    return matches.call(this, sel.replaceAll(':popover-open', '[data-popover-open]'));
  });
  vi.spyOn(HTMLElement.prototype, 'showPopover').mockImplementation(function (this: HTMLElement) {
    toggle(this, true);
  });
  vi.spyOn(HTMLElement.prototype, 'hidePopover').mockImplementation(function (this: HTMLElement) {
    toggle(this, false);
  });
  vi.spyOn(HTMLElement.prototype, 'togglePopover').mockImplementation(function (
    this: HTMLElement,
    force?: unknown,
  ) {
    const open = typeof force === 'boolean' ? force : !Object.hasOwn(this.dataset, 'popoverOpen');
    toggle(this, open);
    return open;
  });
}

describe('settings', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    delete root.dataset.theme;
    root.classList.remove('light', 'dark');
  });

  afterEach(async () => {
    await i18next.changeLanguage('ru');
  });

  it('switches the theme and keeps it on this device', async () => {
    let app = await boot('/settings/appearance');
    const group = await screen.findByRole('radiogroup', { name: 'Тема' });
    expect(within(group).getByRole('radio', { name: 'Светлая' })).toBeChecked();
    expect(screen.getByText('Светлая тема включена по умолчанию.')).toBeInTheDocument();
    await app.user.click(within(group).getByRole('radio', { name: 'Тёмная' }));
    expect(within(group).getByRole('radio', { name: 'Тёмная' })).toBeChecked();
    expect(root.dataset.theme).toBe('dark');
    expect(root).toHaveClass('dark');
    expect(root.style.colorScheme).toBe('dark');
    expect(window.localStorage.getItem('callback:theme')).toBe('"dark"');
    expect(screen.getByText(/Тёмная тема удобнее вечером/)).toBeInTheDocument();
    const { storedKeys } = await import('@/shared/lib/storage');
    expect(storedKeys()).not.toContain('theme');
    app.unmount();
    app = await boot('/settings/appearance');
    await expect(screen.findByRole('radio', { name: 'Тёмная' })).resolves.toBeChecked();
  });

  it('follows the system theme', async () => {
    const { user } = await boot('/settings/appearance');
    await user.click(await screen.findByRole('radio', { name: 'Как в системе' }));
    expect(
      screen.getByText('Сейчас светлая. Тема поменяется вместе с настройкой устройства.'),
    ).toBeInTheDocument();
    expect(root.dataset.theme).toBe('light');
    expect(window.localStorage.getItem('callback:theme')).toBe('"system"');
  });

  it('switches the interface language', async () => {
    popovers();
    let app = await boot('/settings/language');
    await expect(
      screen.findByText('Как будут выглядеть даты и числа'),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText(/90\s000\s₽/)).toBeInTheDocument();
    const select = screen.getByRole('combobox', { name: 'Язык интерфейса' });
    await app.user.click(select);
    await app.user.click(await screen.findByRole('option', { hidden: true, name: 'English' }));
    await expect(screen.findByText('How dates and numbers will look')).resolves.toBeInTheDocument();
    expect(screen.getByText(/RUB\s?90,000|₽\s?90,000|90,000/)).toBeInTheDocument();
    expect(root.lang).toBe('en');
    expect(window.localStorage.getItem('callback:locale')).toBe('"en"');
    app.unmount();
    await i18next.changeLanguage('ru');
    app = await boot('/settings/language');
    await expect(
      screen.findByText('Как будут выглядеть даты и числа'),
    ).resolves.toBeInTheDocument();
  });

  it('navigates between sections and marks the current one', async () => {
    const { router, user } = await boot('/settings/appearance');
    const nav = await screen.findByRole('navigation', { name: 'Разделы настроек' });
    expect(within(nav).getByRole('link', { name: 'Оформление' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await user.click(within(nav).getByRole('link', { name: 'Данные и приватность' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/privacy'));
    expect(within(nav).getByRole('link', { name: 'Данные и приватность' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).getByRole('link', { name: 'Оформление' })).not.toHaveAttribute(
      'aria-current',
    );
    await expect(screen.findByText('Статистика для Callback')).resolves.toBeInTheDocument();
  });
});
