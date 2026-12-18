import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';

async function open(path: string, sample = false) {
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

async function addTarget(
  user: Awaited<ReturnType<typeof open>>['user'],
  name: string,
  tier: RegExp,
) {
  await user.click(screen.getAllByRole('button', { name: 'Добавить компанию' })[0]);
  const dialog = await screen.findByRole('dialog', { name: 'Новая цель' });
  await user.type(within(dialog).getByLabelText('Компания'), name);
  await user.click(within(dialog).getByRole('radio', { name: tier }));
  await user.click(within(dialog).getByRole('button', { name: 'Добавить компанию' }));
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new Error('offline');
    }),
  );
});

describe('TargetsPage', () => {
  it('shows the empty state and adds a company that opens its page', async () => {
    const { user, router } = await open('/targets');
    await expect(screen.findByText('Пока ни одной цели')).resolves.toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Добавить компанию' })[0]);
    const dialog = await screen.findByRole('dialog', { name: 'Новая цель' });
    expect(within(dialog).getByRole('button', { name: 'Добавить компанию' })).toBeDisabled();
    await user.click(within(dialog).getByRole('button', { name: 'Отмена' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Новая цель' })).not.toBeInTheDocument(),
    );
    await addTarget(user, 'Яндекс', /Мечта/);
    await waitFor(() => expect(router.state.location.pathname).toBe('/company/Яндекс'));
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Яндекс' }),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText('В целях: Мечта')).toBeInTheDocument();
  });

  it('groups targets by tier with counts in the header', async () => {
    const { user, router } = await open('/targets');
    await addTarget(user, 'Альфа', /Мечта/);
    await waitFor(() => expect(router.state.location.pathname).toBe('/company/Альфа'));
    await router.navigate({ to: '/targets' });
    await addTarget(user, 'Бета', /Запасной вариант/);
    await waitFor(() => expect(router.state.location.pathname).toBe('/company/Бета'));
    await router.navigate({ to: '/targets' });
    await expect(screen.findByText('2 компании')).resolves.toBeInTheDocument();
    const dream = screen.getByRole('region', { name: 'Мечта' });
    expect(within(dream).getByText('Альфа')).toBeInTheDocument();
    const backup = screen.getByRole('region', { name: 'Запасной вариант' });
    expect(within(backup).getByText('Бета')).toBeInTheDocument();
    expect(within(backup).getByText(/вакансий нет · нет контактов/)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Хорошо бы' })).not.toBeInTheDocument();
  });

  it('suggests well-matched companies from sample vacancies', async () => {
    const { user, router } = await open('/targets', true);
    const card = await screen.findByRole('region', { name: 'Может быть, сюда' });
    expect(within(card).getByText('Альфа Лаб')).toBeInTheDocument();
    expect(within(card).queryByText('Дельта Код')).not.toBeInTheDocument();
    await user.click(within(card).getAllByRole('button', { name: 'В цели' })[0]);
    const dialog = await screen.findByRole('dialog', { name: 'Новая цель' });
    expect(within(dialog).getByLabelText('Компания')).toHaveValue('Альфа Лаб');
    await user.click(within(dialog).getByRole('button', { name: 'Добавить компанию' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/company/Альфа Лаб'));
  });

  it('redirects /targets/<id> to the company page or back to the list', async () => {
    const { user, router } = await open('/targets');
    await addTarget(user, 'Гамма', /Хорошо бы/);
    await waitFor(() => expect(router.state.location.pathname).toBe('/company/Гамма'));
    const { readStored } = await import('@/shared/lib/storage');
    const id = readStored<{ list: Array<{ id: string }> }>('targets', { list: [] }).list[0].id;
    await router.navigate({ to: '/targets/$id', params: { id } });
    await waitFor(() => expect(router.state.location.pathname).toBe('/company/Гамма'));
    await router.navigate({ to: '/targets/$id', params: { id: 'missing' } });
    await waitFor(() => expect(router.state.location.pathname).toBe('/targets'));
  });

  it('shows the Pro gate on the free plan', async () => {
    window.localStorage.clear();
    const { router } = await open('/today');
    const { setDemo } = await import('@/shared/lib/demo');
    setDemo({ plan: 'free' });
    await router.navigate({ to: '/targets' });
    await expect(screen.findByText('Это в Pro')).resolves.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Посмотреть тарифы' })).toBeInTheDocument();
  });
});

describe('People and next move', () => {
  it('adds a person, drafts a message, marks it sent and records a reply', async () => {
    const { user, router } = await open('/targets');
    await addTarget(user, 'Дельта', /Мечта/);
    await waitFor(() => expect(router.state.location.pathname).toBe('/company/Дельта'));
    const people = await screen.findByRole('region', { name: 'Люди внутри' });
    await user.click(within(people).getByRole('button', { name: 'Добавить человека' }));
    const dialog = await screen.findByRole('dialog', { name: 'Человек в Дельта' });
    await user.type(within(dialog).getByLabelText('Имя'), 'Мария Иванова');
    await user.type(within(dialog).getByLabelText('Кто это'), 'Рекрутер');
    await user.click(within(dialog).getByRole('button', { name: 'Добавить человека' }));
    await expect(within(people).findByText('Мария Иванова')).resolves.toBeInTheDocument();
    expect(within(people).getByText(/Рекрутер · Telegram · ещё не писали/)).toBeInTheDocument();

    await user.click(within(people).getByRole('button', { name: 'Написать' }));
    const draft = await screen.findByRole('dialog', { name: 'Сообщение · Мария Иванова' });
    const text = within(draft).getByLabelText('Текст') as HTMLTextAreaElement;
    expect(text.value).toMatch(/^Здравствуйте, Мария!/);
    expect(text.value).toContain('смотрю на Дельта');
    await user.click(within(draft).getByRole('button', { name: 'Отправлено' }));
    await expect(screen.findByText('Отметили')).resolves.toBeInTheDocument();
    expect(screen.getByText('Напомним через неделю, если не ответят.')).toBeInTheDocument();
    await expect(within(people).findByText(/написали сегодня/)).resolves.toBeInTheDocument();
    expect(within(people).getByRole('button', { name: 'Напомнить' })).toBeInTheDocument();
    const next = screen.getByRole('region', { name: 'Следующий шаг' });
    expect(within(next).getByText(/^Напомним /)).toBeInTheDocument();

    await user.click(within(people).getByRole('button', { name: 'Ещё: Мария Иванова' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Пришёл ответ', hidden: true }));
    await expect(within(people).findByText('Есть ответ')).resolves.toBeInTheDocument();
    expect(within(next).getByText(/Напоминания нет/)).toBeInTheDocument();

    await user.click(within(people).getByRole('button', { name: 'Ещё: Мария Иванова' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Удалить', hidden: true }));
    await waitFor(() =>
      expect(within(people).queryByText('Мария Иванова')).not.toBeInTheDocument(),
    );
  });

  it('sets and clears a follow-up date', async () => {
    const { user, router } = await open('/targets');
    await addTarget(user, 'Эпсилон', /Хорошо бы/);
    await waitFor(() => expect(router.state.location.pathname).toBe('/company/Эпсилон'));
    const next = await screen.findByRole('region', { name: 'Следующий шаг' });
    const set = within(next).getByRole('button', { name: 'Напомнить' });
    expect(set).toBeDisabled();
    const year = new Date().getFullYear() + 1;
    await user.type(within(next).getByLabelText('Когда'), `15.03.${year}`);
    await waitFor(() => expect(set).toBeEnabled());
    await user.click(set);
    await expect(within(next).findByText(/^Напомним 15 марта/)).resolves.toBeInTheDocument();
    await user.click(within(next).getByRole('button', { name: 'Убрать' }));
    await expect(within(next).findByText(/Напоминания нет/)).resolves.toBeInTheDocument();
  });
});
