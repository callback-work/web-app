import { describe, it, expect, beforeEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import { db } from '@/shared/api/db';
import type { Application } from '@/shared/model/types';
import { correctionsStore } from '../model/corrections';
import { daysAgo, goTo, menuItem, openAt, resetData, seedApps, toastAction } from '../testkit';

async function openApp(patch: Partial<Application> = {}, company = 'Альфа') {
  const r = await openAt('/tracker');
  const [a] = await seedApps([
    { company, title: 'Аналитик', source: 'hh', status: 'sent', sentAt: daysAgo(3), patch },
  ]);
  await r.client.invalidateQueries();
  await goTo(r, `/tracker/${a.id}`);
  await screen.findByRole('heading', { level: 1, name: company });
  return { ...r, id: a.id };
}

const stored = (id: string) => db.applications.find((a) => a.id === id)!;
const card = (title: string) =>
  screen.getByRole('heading', { name: title }).closest('section') as HTMLElement;

beforeEach(async () => {
  correctionsStore.set({ list: [] });
  await resetData();
});

describe('ApplicationPage', () => {
  it('shows not found for an unknown id', async () => {
    await openAt('/tracker/nope');
    await expect(screen.findByText('Отклик не найден')).resolves.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'К откликам' })).toHaveAttribute('href', '/#/tracker');
  });

  it('shows a waiting application with its path', async () => {
    await openApp();
    expect(screen.getByText('Аналитик · hh.ru')).toBeInTheDocument();
    expect(
      within(card('Ждём ответа')).getByText('3 дня без ответа. Обычно отвечают в течение недели.'),
    ).toBeInTheDocument();
    const path = card('Путь отклика');
    expect(within(path).getByText('Ответ или просмотр резюме')).toBeInTheDocument();
    expect(within(path).getByText('Вы отметили в Callback')).toBeInTheDocument();
  });

  it('changes status with a quick button and undoes it', async () => {
    const { user, id } = await openApp();
    await user.click(within(card('Что изменилось?')).getByRole('button', { name: 'Просмотрен' }));
    const undo = await toastAction('Новый статус', 'Отменить');
    await waitFor(() => expect(stored(id).status).toBe('viewed'));
    await expect(
      within(card('Что изменилось?')).findByRole('button', { name: 'Тестовое' }),
    ).resolves.toBeInTheDocument();
    await user.click(undo);
    await waitFor(() => expect(stored(id).status).toBe('sent'));
    expect(stored(id).history).toHaveLength(1);
  });

  it('rejects through the status dialog and archives', async () => {
    const { user, id } = await openApp();
    await user.click(screen.getByRole('button', { name: 'Сменить статус' }));
    const dialog = await screen.findByRole('dialog', { name: 'Сменить статус' });
    await user.click(within(dialog).getByRole('radio', { name: 'Отказ' }));
    expect(
      within(dialog).getByText(
        'Это итог отклика. Дальше статус не меняется, отклик уйдёт в архив.',
      ),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('radio', { name: 'Звонок' }));
    await user.click(within(dialog).getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(stored(id)).toMatchObject({ status: 'rejected', archived: true }));
    await expect(screen.findByRole('heading', { name: 'Отказ' })).resolves.toBeInTheDocument();
    expect(screen.getByText('Это шаблонный ответ, он не про вас лично.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Что изменилось?' })).not.toBeInTheDocument();
  });

  it('says there is nothing to change for a final status', async () => {
    const { user } = await openApp({ status: 'rejected', archived: true });
    await user.click(screen.getByRole('button', { name: 'Сменить статус' }));
    const dialog = await screen.findByRole('dialog', { name: 'Сменить статус' });
    expect(
      within(dialog).getByText('Дальше менять нечего: у отклика уже итог.'),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Сохранить' })).not.toBeInTheDocument();
  });

  it('archives and restores from the header menu', async () => {
    const { user, id } = await openApp();
    await user.click(screen.getByRole('button', { name: 'Ещё: Альфа' }));
    await user.click(menuItem('Ещё: Альфа', 'В архив'));
    await screen.findByText('Альфа: в архиве');
    await waitFor(() => expect(stored(id).archived).toBe(true));
    await waitFor(() => expect(menuItem('Ещё: Альфа', 'Вернуть из архива')).toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Ещё: Альфа' }));
    await user.click(menuItem('Ещё: Альфа', 'Вернуть из архива'));
    await screen.findByText('Альфа: снова в активных');
    await waitFor(() => expect(stored(id).archived).toBe(false));
  });

  it('removes and goes back to the list', async () => {
    const { user, router, id } = await openApp();
    await user.click(screen.getByRole('button', { name: 'Ещё: Альфа' }));
    await user.click(menuItem('Ещё: Альфа', 'Удалить'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/tracker'));
    expect(db.applications.find((a) => a.id === id)).toBeUndefined();
  });

  it('adds and edits notes', async () => {
    const { user, id } = await openApp();
    await user.click(within(card('Заметки')).getByRole('button', { name: 'Добавить заметку' }));
    const dialog = await screen.findByRole('dialog', { name: 'Заметки' });
    await user.type(within(dialog).getByRole('textbox'), '  Руководитель — Анна  ');
    await user.click(within(dialog).getByRole('button', { name: 'Сохранить' }));
    await expect(
      within(card('Заметки')).findByRole('button', { name: 'Руководитель — Анна' }),
    ).resolves.toBeInTheDocument();
    expect(stored(id).notes).toBe('Руководитель — Анна');
  });

  it('adds a contact and validates the email', async () => {
    const { user, id } = await openApp();
    expect(
      within(card('Контакт')).getByText(
        'Кто пишет от компании и как с ним связаться. Адрес попадёт в черновики писем.',
      ),
    ).toBeInTheDocument();
    await user.click(within(card('Контакт')).getByRole('button', { name: 'Добавить контакт' }));
    const dialog = await screen.findByRole('dialog', { name: 'Новый контакт' });
    const save = within(dialog).getByRole('button', { name: 'Сохранить' });
    expect(save).toBeDisabled();
    await user.type(within(dialog).getByLabelText('Имя'), 'Анна Петрова');
    await user.type(within(dialog).getByLabelText('Почта'), 'anna@');
    expect(within(dialog).getByText('Похоже, в адресе ошибка')).toBeInTheDocument();
    expect(save).toBeDisabled();
    await user.type(within(dialog).getByLabelText('Почта'), 'acme.ru');
    await user.click(save);
    await screen.findByText('Контакт сохранён');
    const contact = card('Контакт');
    await expect(within(contact).findByText('Анна Петрова')).resolves.toBeInTheDocument();
    expect(within(contact).getByRole('link', { name: 'anna@acme.ru' })).toHaveAttribute(
      'href',
      'mailto:anna@acme.ru',
    );
    expect(stored(id)).toMatchObject({
      person: { name: 'Анна Петрова', email: 'anna@acme.ru' },
      contact: 'Анна Петрова · anna@acme.ru',
    });
  });

  it('shows a legacy contact line parsed into a person', async () => {
    await openApp({ contact: 'Ольга, HR · olga@pixel.ru' });
    const contact = card('Контакт');
    expect(within(contact).getByText('Ольга')).toBeInTheDocument();
    expect(within(contact).getByText('HR · Альфа')).toBeInTheDocument();
    expect(within(contact).getByRole('link', { name: 'olga@pixel.ru' })).toBeInTheDocument();
  });

  it('confirms a suspected rejection from mail', async () => {
    const { user, id } = await openApp({
      status: 'viewed',
      needsReview: true,
      next: { kind: 'confirm_reject' },
      history: [
        { status: 'sent', at: daysAgo(3), source: 'manual' },
        {
          status: 'viewed',
          at: daysAgo(1),
          source: 'mail',
          quote: 'К сожалению, сейчас мы не готовы',
        },
      ],
    });
    const review = card('Письмо похоже на отказ');
    expect(within(review).getByText('К сожалению, сейчас мы не готовы')).toBeInTheDocument();
    await user.click(within(review).getByRole('button', { name: 'Да, это отказ' }));
    await waitFor(() =>
      expect(stored(id)).toMatchObject({ status: 'rejected', archived: true, needsReview: false }),
    );
  });

  it('keeps waiting when the letter is not a rejection', async () => {
    const { user, id } = await openApp({
      status: 'viewed',
      needsReview: true,
      next: { kind: 'confirm_reject' },
      history: [{ status: 'viewed', at: daysAgo(1), source: 'mail' }],
    });
    await user.click(
      within(card('Письмо похоже на отказ')).getByRole('button', { name: 'Нет, ждём дальше' }),
    );
    await waitFor(() =>
      expect(stored(id)).toMatchObject({
        status: 'viewed',
        needsReview: false,
        next: { kind: 'wait' },
      }),
    );
  });

  it('corrects a status recognized from mail', async () => {
    const { user, id } = await openApp({
      status: 'invited',
      history: [
        { status: 'sent', at: daysAgo(3), source: 'manual' },
        {
          status: 'invited',
          at: daysAgo(1),
          source: 'mail',
          quote: 'Пишите на hr@acme.ru',
          confidence: 0.6,
        },
      ],
    });
    expect(
      screen.getByText('Письмо · Callback почти уверен, проверьте цитату'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Распознано неверно' }));
    const dialog = await screen.findByRole('dialog', { name: 'Что было в письме' });
    await user.click(within(dialog).getByRole('radio', { name: 'Тестовое' }));
    await user.click(within(dialog).getByRole('button', { name: 'Сохранить' }));
    await screen.findByText('Исправили. Спасибо, учтём в правилах');
    await waitFor(() =>
      expect(stored(id)).toMatchObject({ status: 'test_task', next: { kind: 'test' } }),
    );
    expect(correctionsStore.get().list[0]).toMatchObject({
      company: 'Альфа',
      was: 'invited',
      now: 'test_task',
    });
  });

  it('takes back a status from mail', async () => {
    const { user, id } = await openApp({
      status: 'viewed',
      history: [
        { status: 'sent', at: daysAgo(3), source: 'manual' },
        { status: 'viewed', at: daysAgo(1), source: 'mail' },
      ],
    });
    await user.click(within(card('Путь отклика')).getByRole('button', { name: 'Отменить' }));
    await screen.findByText('Статус снова');
    await waitFor(() => expect(stored(id).status).toBe('sent'));
  });
});
