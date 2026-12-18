import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';

async function open(path: string, plan: 'free' | 'pro' = 'free') {
  vi.resetModules();
  indexedDB = new IDBFactory();
  await (await import('@/app/data')).openData();
  (await import('@/shared/lib/demo')).setDemo({ plan });
  const { renderApp } = await import('@/test/app');
  return renderApp(path);
}

const demo = async () => (await import('@/shared/lib/demo')).demoStore.get();

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new Error('offline'))),
  );
});

describe('PlansPage', () => {
  it('starts the Pro trial from the monthly plan', async () => {
    const { user, router } = await open('/plans');
    const group = await screen.findByRole('radiogroup', { name: 'Тариф' });
    expect(within(group).getByRole('radio', { name: /Pro, месяц/ })).toBeChecked();
    expect(within(group).getByText('7 дней бесплатно')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Попробовать 7 дней' }));
    expect(await screen.findByText('Пробный Pro включён на 7 дней')).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/plan'));
    expect((await demo()).plan).toBe('pro');
    expect(await screen.findByRole('region', { name: 'Callback Pro' })).toBeInTheDocument();
  });

  it('links other plans to the payment page', async () => {
    const { user, router } = await open('/plans');
    await user.click(await screen.findByRole('radio', { name: /Pro, 3 месяца/ }));
    const buy = await screen.findByRole('link', { name: /^Оплатить 1\s690/ });
    await user.click(buy);
    await waitFor(() => expect(router.state.location.pathname).toBe('/pay'));
    expect(router.state.location.search).toMatchObject({ plan: 'quarter' });
  });

  it('disables buying while offline', async () => {
    const { router } = await open('/today');
    (await import('@/shared/lib/demo')).setDemo({ screen: 'offline' });
    await router.navigate({ to: '/plans' });
    expect(await screen.findByText(/Оплата сейчас недоступна: нет сети/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Попробовать 7 дней' })).toBeDisabled();
  });

  it('restores Pro by logging in with an emailed code', async () => {
    const { user, router } = await open('/plans');
    await user.click(await screen.findByRole('button', { name: 'Войти' }));
    await waitFor(() => expect(router.state.location.search).toMatchObject({ login: true }));
    const dialog = await screen.findByRole('dialog', { name: 'Вход по коду' });
    expect(within(dialog).getByLabelText('Почта')).toHaveValue('v.dodonov@gmail.com');
    await user.click(within(dialog).getByRole('button', { name: 'Получить код' }));
    expect(
      await within(dialog).findByText(/Отправили код на почту. Повторить через 42 с/),
    ).toBeInTheDocument();
    const submit = within(dialog).getByRole('button', { name: 'Войти' });
    expect(submit).toBeDisabled();
    await user.type(within(dialog).getByLabelText('Код из письма'), '000000');
    await user.click(submit);
    expect(await within(dialog).findByText(/Код устарел/)).toBeInTheDocument();
    expect((await demo()).plan).toBe('free');
    await user.clear(within(dialog).getByLabelText('Код из письма'));
    await user.type(within(dialog).getByLabelText('Код из письма'), '482913');
    await user.click(within(dialog).getByRole('button', { name: 'Войти' }));
    expect(await screen.findByText('Вы вошли')).toBeInTheDocument();
    expect((await demo()).plan).toBe('pro');
  });
});

describe('PayPage', () => {
  it('pays with a valid card and lands on the plan settings', async () => {
    const { user, router } = await open('/pay?plan=month');
    expect(await screen.findByText('7 дней бесплатно', { exact: false })).toBeInTheDocument();
    const pay = screen.getByRole('button', { name: /^Оплатить 790/ });
    expect(pay).toBeDisabled();
    const card = screen.getByLabelText('Номер карты');
    await user.type(card, '4242424242424242');
    expect(card).toHaveValue('4242 4242 4242 4242');
    await user.click(pay);
    expect(
      await screen.findByText('Проверяем оплату. Обычно это несколько секунд.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/plan'), {
      timeout: 3000,
    });
    expect(router.state.location.search).toMatchObject({ paid: true });
    expect(await screen.findByText(/^Оплата прошла. Pro включён до/)).toBeInTheDocument();
    expect((await demo()).plan).toBe('pro');
  });

  it('shows a declined payment for test cards starting with 4000', async () => {
    const { user } = await open('/pay?plan=week');
    await user.type(await screen.findByLabelText('Номер карты'), '4000000000000002');
    await user.click(screen.getByRole('button', { name: /^Оплатить 299/ }));
    expect(
      await screen.findByText('Банк отклонил оплату: недостаточно средств.', {}, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect((await demo()).plan).toBe('free');
    await user.click(screen.getByRole('button', { name: 'Попробовать снова' }));
    await waitFor(() =>
      expect(
        screen.queryByText('Банк отклонил оплату: недостаточно средств.'),
      ).not.toBeInTheDocument(),
    );
  });
});

describe('PlanSettings', () => {
  it('shows free plan limits and the invite card', async () => {
    const { user } = await open('/settings/plan');
    expect(await screen.findByRole('region', { name: 'Бесплатный тариф' })).toBeInTheDocument();
    expect(screen.getByText(/^Осталось [0-3]$/)).toBeInTheDocument();
    expect(screen.getByText('Сейчас 0')).toBeInTheDocument();
    const invite = screen.getByRole('region', { name: 'Пригласить друга' });
    const link = within(invite).getByLabelText('Ваша ссылка') as HTMLInputElement;
    expect(link.value).toMatch(/#\/welcome\?ref=[A-Z0-9]{6}$/);
    await user.click(within(invite).getByRole('button', { name: 'Скопировать' }));
    expect(await screen.findByText('Скопировано')).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(link.value);
    expect(within(invite).getByText('По ссылке пока никто не пришёл')).toBeInTheDocument();
  });

  it('manages the Pro subscription', async () => {
    const { user } = await open('/settings/plan', 'pro');
    const pro = await screen.findByRole('region', { name: 'Callback Pro' });
    await user.click(within(pro).getByRole('button', { name: 'Отменить подписку' }));
    expect(await screen.findByText(/^Подписка отменена. Pro работает до/)).toBeInTheDocument();
    expect(
      within(pro).queryByRole('button', { name: 'Отменить подписку' }),
    ).not.toBeInTheDocument();
    const where = screen.getByRole('region', { name: 'Где включён Pro' });
    await user.click(within(where).getByRole('button', { name: 'Отключить' }));
    expect(await screen.findByText('Pro отключён на другом устройстве')).toBeInTheDocument();
    expect(within(where).queryByText('Edge на рабочем компьютере')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Выйти' }));
    expect(await screen.findByRole('region', { name: 'Бесплатный тариф' })).toBeInTheDocument();
    expect((await demo()).plan).toBe('free');
  });
});
