import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';

async function open(path: string, sample = true) {
  vi.resetModules();
  indexedDB = new IDBFactory();
  if (sample) {
    window.localStorage.setItem('callback:space', 'sample');
  }
  const { openData } = await import('@/app/data');
  await openData();
  const { renderApp } = await import('@/test/app');
  return renderApp(path);
}

const profile = async () => {
  const { profileStore } = await import('@/features/profile/model/store');
  return profileStore.get();
};

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new Error('offline');
    }),
  );
});

describe('ProfileSettings', () => {
  it('shows the sample search profile', async () => {
    await open('/settings/profile');
    const card = await screen.findByRole('region', { name: 'Профиль поиска' });
    expect(within(card).getByText('Аналитик данных')).toBeInTheDocument();
    expect(within(card).getByText('Продуктовый аналитик')).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'Добавить роль' })).not.toBeInTheDocument();
    expect(within(card).getByLabelText('Города')).toHaveValue('Москва');
    expect(
      within(within(card).getByRole('radiogroup', { name: 'Формат' })).getByRole('radio', {
        name: 'Гибрид',
      }),
    ).toBeChecked();
    expect(within(card).getByText('Ритейл Медиа')).toBeInTheDocument();
  });

  it('replaces a role and saves it', async () => {
    const { user } = await open('/settings/profile');
    const card = await screen.findByRole('region', { name: 'Профиль поиска' });
    await user.click(
      within(card).getByRole('button', { name: 'Убрать роль Продуктовый аналитик' }),
    );
    await waitFor(async () => {
      const p = await profile();
      expect(p.roles).toStrictEqual(['Аналитик данных']);
    });
    await user.click(await within(card).findByRole('button', { name: 'Добавить роль' }));
    const input = await within(card).findByRole('combobox', { name: 'Добавить роль' });
    await user.type(input, 'BI-аналитик');
    await user.click(within(card).getByRole('button', { name: 'Сохранить' }));
    await waitFor(async () => {
      const p = await profile();
      expect(p.roles).toStrictEqual(['Аналитик данных', 'BI-аналитик']);
    });
    expect(within(card).getByText('BI-аналитик')).toBeInTheDocument();
    const { readStored } = await import('@/shared/lib/storage');
    expect(readStored<{ roles: string[] }>('profile', { roles: [] }).roles).toStrictEqual([
      'Аналитик данных',
      'BI-аналитик',
    ]);
  });

  it('updates format, level, pace and validates the salary range', async () => {
    const { user } = await open('/settings/profile');
    const card = await screen.findByRole('region', { name: 'Профиль поиска' });
    await user.click(
      within(within(card).getByRole('radiogroup', { name: 'Формат' })).getByRole('radio', {
        name: 'Удалённо',
      }),
    );
    await user.click(
      within(within(card).getByRole('radiogroup', { name: 'Уровень' })).getByRole('radio', {
        name: 'Middle',
      }),
    );
    await user.click(
      within(within(card).getByRole('radiogroup', { name: 'Темп, откликов в неделю' })).getByRole(
        'radio',
        { name: 'Много, 10' },
      ),
    );
    await waitFor(async () => {
      await expect(profile()).resolves.toMatchObject({
        format: 'remote',
        level: 'middle',
        pace: 'hard',
      });
    });
    expect(
      within(card).getByLabelText<HTMLInputElement>('Зарплата от').value.replaceAll(/\s/g, ''),
    ).toBe('80000');
    await user.type(within(card).getByLabelText('До'), '50000');
    await user.tab();
    await expect(
      within(card).findByText('Верхняя граница меньше нижней'),
    ).resolves.toBeInTheDocument();
    const saved = await profile();
    expect(saved.salaryTo).toBe(50_000);
  });

  it('stops hiding former employers', async () => {
    const { user } = await open('/settings/profile');
    const card = await screen.findByRole('region', { name: 'Профиль поиска' });
    const toggle = within(card).getByRole('switch', { name: 'Не показывать моих работодателей' });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    await waitFor(() => expect(within(card).queryByText('Ритейл Медиа')).not.toBeInTheDocument());
    const saved = await profile();
    expect(saved.hideEmployers).toBe(false);
  });
});

describe('AutosearchPage', () => {
  it('builds the hh query from the profile', async () => {
    await open('/profile/autosearch');
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Свежие вакансии первым' }),
    ).resolves.toBeInTheDocument();
    expect(
      screen.getByText(/Запрос уже собран из профиля: аналитик данных, Москва, гибрид, от 80\s000/),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Открыть поиск на hh' })).toHaveAttribute(
      'href',
      `https://hh.ru/search/vacancy?text=${encodeURIComponent('Аналитик данных')}&salary=80000`,
    );
  });

  it('waits for the first autosearch email after setup', async () => {
    const { user } = await open('/profile/autosearch');
    await user.click(await screen.findByRole('button', { name: 'Готово' }));
    await expect(
      screen.findByText('Ждём первое письмо автопоиска hh. Обычно оно приходит в течение часа.'),
    ).resolves.toBeInTheDocument();
    const saved = await profile();
    expect(saved.autosearch).toBe('waiting');
    const { setDemo } = await import('@/shared/lib/demo');
    setDemo({ screen: 'error' });
    await expect(
      screen.findByText('Писем автопоиска hh нет уже 2 дня. Возможно, письма выключены.'),
    ).resolves.toBeInTheDocument();
    const popup = vi.spyOn(window, 'open').mockReturnValue(null);
    await user.click(screen.getByRole('button', { name: 'Открыть настройки hh' }));
    expect(popup).toHaveBeenCalledWith('https://hh.ru/applicant/autosearch', '_blank', 'noopener');
  });

  it('turns autosearch off for people without hh', async () => {
    const { user } = await open('/profile/autosearch');
    await user.click(await screen.findByRole('button', { name: 'Не пользуюсь hh' }));
    await expect(screen.findByText('Хорошо')).resolves.toBeInTheDocument();
    const saved = await profile();
    expect(saved.autosearch).toBe('off');
  });
});
