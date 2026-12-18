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

const OFFER =
  'Оклад 150 000 рублей до вычета НДФЛ. Годовая премия до 20% от оклада. Испытательный срок 3 месяца. Отпуск 28 календарных дней, ДМС, гибридный формат, оформление по трудовому договору. Выход 01.02.2027. Просим дать ответ до 20.01.2027.';

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new Error('offline');
    }),
  );
});

describe('OfferPage', () => {
  it('shows what to clarify when the offer is empty', async () => {
    await open('/offer/lab');
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Оффер' }),
    ).resolves.toBeInTheDocument();
    await expect(screen.findByText('Лаборатория Т · Стажёр-аналитик')).resolves.toBeInTheDocument();
    expect(
      screen.getByText('Укажите оклад, и посчитаем, сколько придёт на счёт.'),
    ).toBeInTheDocument();
    const asks = screen.getByRole('region', { name: 'Что уточнить' });
    for (const title of [
      'Оклад',
      'Испытательный срок',
      'Договор',
      'Отпуск',
      'Формат работы',
      'Дата выхода',
    ]) {
      expect(within(asks).getByText(title)).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Разобрать' })).toBeDisabled();
  });

  it('parses pasted offer text, calculates net pay and persists terms', async () => {
    const { user } = await open('/offer/lab');
    const text = await screen.findByLabelText('Письмо или документ с предложением');
    await user.click(text);
    await user.paste(OFFER);
    await user.click(screen.getByRole('button', { name: 'Разобрать' }));
    await expect(screen.findByText('Нашли 9 из 9 полей')).resolves.toBeInTheDocument();
    const net = screen.getByRole('region', { name: 'На руки' });
    expect(within(net).getByText(/130\s500/)).toBeInTheDocument();
    expect(within(net).getByText('За год с премией')).toBeInTheDocument();
    expect(within(net).getByText(/НДФЛ по прогрессивной шкале/)).toBeInTheDocument();
    const asks = screen.getByRole('region', { name: 'Что уточнить' });
    expect(within(asks).getByText('Премия')).toBeInTheDocument();
    expect(within(asks).queryByText('Дата выхода')).not.toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'ДМС' })).toBeChecked();
    await waitFor(
      async () => {
        const { db } = await import('@/shared/api/db');
        expect(db.applications.find((a) => a.id === 'lab')?.offer).toMatchObject({
          salary: 150_000,
          bonus: 0.2,
          probation: 3,
          vacation: 28,
          contract: 'tk',
          format: 'hybrid',
          dms: true,
        });
      },
      { timeout: 2000 },
    );
  });

  it('switches between terms, comparison and money talk tabs', async () => {
    const { user, router } = await open('/offer/lab');
    const text = await screen.findByLabelText('Письмо или документ с предложением');
    await user.click(text);
    await user.paste(OFFER);
    await user.click(screen.getByRole('button', { name: 'Разобрать' }));
    await screen.findByText('Нашли 9 из 9 полей');
    await user.click(screen.getByRole('tab', { name: 'Сравнение' }));
    await waitFor(() => expect(router.state.location.search).toMatchObject({ tab: 'compare' }));
    await expect(
      screen.findByText(
        'Пока оффер один. Укажите, сколько получаете сейчас, чтобы было с чем сравнить.',
      ),
    ).resolves.toBeInTheDocument();
    await expect(
      screen.findByRole('columnheader', { name: /Лаборатория Т/ }),
    ).resolves.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('row', { name: /Договор/ })).toHaveTextContent('Трудовой договор'),
    );
    await user.click(screen.getByRole('tab', { name: 'Разговор о деньгах' }));
    await expect(screen.findByText('Обсудить условия, а не оклад')).resolves.toBeInTheDocument();
    expect(screen.getByText(/Оффер не ниже ни одного вашего ориентира/)).toBeInTheDocument();
    expect(screen.getByText('Ваш минимум')).toBeInTheDocument();
  });

  it('suggests a counter offer when the salary is below the profile minimum', async () => {
    const { user } = await open('/offer/lab?tab=talk');
    await expect(
      screen.findByText('Укажите оклад на вкладке «Условия», и подскажем, что предложить.'),
    ).resolves.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Условия' }));
    const text = await screen.findByLabelText('Письмо или документ с предложением');
    await user.click(text);
    await user.paste('Оклад 60 000 рублей на руки');
    await user.click(screen.getByRole('button', { name: 'Разобрать' }));
    await expect(screen.findByText('Сумма в оффере уже на руки.')).resolves.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Разговор о деньгах' }));
    await expect(screen.findByText(/^Попросить 80\s000/)).resolves.toBeInTheDocument();
    expect(screen.getByText(/Оффер ниже вашего минимума из профиля/)).toBeInTheDocument();
  });

  it('shows the not found state for a missing application', async () => {
    await open('/offer/nope');
    await expect(screen.findByText('Отклик не найден')).resolves.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'К откликам' })).toBeInTheDocument();
  });

  it('is gated behind Pro', async () => {
    const { router } = await open('/today');
    const { setDemo } = await import('@/shared/lib/demo');
    setDemo({ plan: 'free' });
    await router.navigate({ to: '/offer/$id', params: { id: 'lab' } });
    await expect(screen.findByText('Это в Pro')).resolves.toBeInTheDocument();
    expect(screen.queryByLabelText('Письмо или документ с предложением')).not.toBeInTheDocument();
  });
});
