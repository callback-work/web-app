import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '@/test/app';
import { db, persist } from '@/shared/api/db';
import { connectLocal, disconnectLocal } from '@/features/models/model/store';

const TEXT = `Иван Петров
ivan.petrov@mail.ru, +7 999 123-45-67
Аналитик данных
Опыт: Альфа Лаб, стажёр-аналитик, июнь 2025 — сейчас. Собирал отчёты в Power BI, писал SQL-запросы.
Навыки: SQL, Power BI, Python`;
const PARSED = {
  role: 'аналитик данных',
  city: 'Москва',
  summary: '',
  experience: [
    {
      company: 'Альфа Лаб',
      role: 'стажёр-аналитик',
      from: '2025-06',
      to: '',
      place: '',
      about: '',
      bullets: ['Собирал отчёты в Power BI', 'Писал SQL-запросы'],
    },
  ],
  projects: [],
  educations: [],
  skills: ['SQL', 'Power BI', 'Python'],
  extra: [],
  doubts: [],
};
const ndjson = (content: string) =>
  new Response(`${JSON.stringify({ message: { content } })}\n${JSON.stringify({ done: true })}\n`);

function ollama(content: string) {
  const fn = vi.fn(async (url: RequestInfo | URL) =>
    String(url).endsWith('/api/chat') ? ndjson(content) : new Response('{}', { status: 404 }),
  );
  vi.stubGlobal('fetch', fn);
  return fn;
}

async function openTextForm() {
  const view = await renderApp('/resumes');
  const { user } = view;
  await user.click((await screen.findAllByRole('button', { name: 'Добавить резюме' }))[0]);
  const dialog = await screen.findByRole('dialog', { name: 'Добавить резюме' });
  await user.click(within(dialog).getByRole('button', { name: /Вставить текст/ }));
  await user.click(within(dialog).getByLabelText('Текст резюме'));
  await user.paste(TEXT);
  return { ...view, dialog };
}

beforeEach(async () => {
  db.resumes.length = 0;
  persist();
  disconnectLocal();
});

describe('AddResumeDialog', () => {
  it('adds a resume from pasted text and shows it in the list as the main one', async () => {
    connectLocal('http://localhost:11434', 'llama3.1:8b');
    const fetch = ollama(JSON.stringify(PARSED));
    const { user, dialog, router } = await openTextForm();
    await expect(screen.findByText('Здесь будут ваши резюме')).resolves.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Разобрать' }));
    const consent = await screen.findByRole('dialog', { name: 'Перед началом' });
    await user.click(within(consent).getByRole('button', { name: 'Принимаю и продолжаю' }));
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/resumes\/r-/));
    await expect(
      screen.findByRole('heading', { name: 'Разбираем резюме' }),
    ).resolves.toBeInTheDocument();
    const sent = JSON.parse(
      String((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body),
    );
    expect(sent.messages[1].content).not.toMatch(/ivan|999|Петров/);
    expect(sent.stream).toBe(true);

    await router.navigate({ to: '/resumes' });
    const item = await screen.findByRole('listitem');
    expect(within(item).getByText('Аналитик данных')).toBeInTheDocument();
    expect(within(item).getByText('Основа')).toBeInTheDocument();
    expect(db.resumes[0]).toMatchObject({
      name: 'Иван Петров',
      email: 'ivan.petrov@mail.ru',
      main: true,
      skills: ['SQL', 'Power BI', 'Python'],
    });
  });

  it('shows the parsed resume for review', async () => {
    connectLocal('http://localhost:11434', 'llama3.1:8b');
    ollama(JSON.stringify(PARSED));
    const { user, dialog } = await openTextForm();
    await user.click(within(dialog).getByRole('button', { name: 'Разобрать' }));
    const consent = screen.queryByRole('dialog', { name: 'Перед началом' });
    if (consent) {
      await user.click(within(consent).getByRole('button', { name: 'Принимаю и продолжаю' }));
    }
    await expect(
      screen.findByRole('heading', { name: 'Проверьте разбор резюме' }, { timeout: 5000 }),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText('Стажёр-аналитик, Альфа Лаб')).toBeInTheDocument();
    expect(screen.getByText('ivan.petrov@mail.ru')).toBeInTheDocument();
    expect(screen.getByText('Python')).toBeInTheDocument();
  }, 10_000);

  it('tells the user when the model reply cannot be read', async () => {
    connectLocal('http://localhost:11434', 'llama3.1:8b');
    ollama('{"role": "аналитик", "experience": [');
    const { user, dialog, router } = await openTextForm();
    await user.click(within(dialog).getByRole('button', { name: 'Разобрать' }));
    const consent = screen.queryByRole('dialog', { name: 'Перед началом' });
    if (consent) {
      await user.click(within(consent).getByRole('button', { name: 'Принимаю и продолжаю' }));
    }
    await expect(
      within(dialog).findByText(/Модель не разобрала резюме/),
    ).resolves.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/resumes');
    expect(db.resumes).toHaveLength(0);
  });

  it('asks to connect a model when there is none', async () => {
    const fetch = ollama('{}');
    const { user, dialog, router } = await openTextForm();
    expect(
      within(dialog).getByText(
        'Для этого нужна модель: свой ключ провайдера или модель на этом компьютере.',
      ),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Разобрать' }));
    const consent = screen.queryByRole('dialog', { name: 'Перед началом' });
    if (consent) {
      await user.click(within(consent).getByRole('button', { name: 'Принимаю и продолжаю' }));
    }
    await waitFor(() =>
      expect(within(dialog).getAllByText(/Для этого нужна модель/)).toHaveLength(1),
    );
    expect(fetch).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('link', { name: 'Подключить' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/models'));
  });

  it('keeps the parse button off until there is enough text', async () => {
    const { user } = await renderApp('/resumes?add=true');
    const dialog = await screen.findByRole('dialog', { name: 'Добавить резюме' });
    await user.click(within(dialog).getByRole('button', { name: /Рассказать о себе/ }));
    await user.type(within(dialog).getByLabelText('Расскажите о себе'), 'Учился');
    expect(within(dialog).getByRole('button', { name: 'Разобрать' })).toBeDisabled();
    await user.click(within(dialog).getByRole('button', { name: 'Назад' }));
    expect(within(dialog).getByText('Перетащите файл сюда')).toBeInTheDocument();
  });
});
