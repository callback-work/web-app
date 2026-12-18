import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '@/test/app';
import { vacanciesApi } from '../api/vacancies.api';
import { connectLocal, disconnectLocal } from '@/features/models/model/store';

const TEXT = `Аналитик данных в маркетплейс
Компания: Северный Ветер
Требования:
- SQL
- Python
- Tableau`;
const ANALYSIS = {
  title: 'Аналитик данных',
  company: 'Северный Ветер',
  city: 'Казань',
  format: 'remote',
  salaryFrom: 120_000,
  salaryTo: null,
  duties: ['Считать метрики маркетплейса'],
  requirements: [
    { text: 'SQL', must: true, have: 'yes', evidence: 'Писал запросы к базе' },
    { text: 'Python', must: true, have: 'yes', evidence: '' },
    { text: 'Tableau', must: false, have: 'no', evidence: '' },
  ],
};

const bodyOf = (init?: RequestInit) => (typeof init?.body === 'string' ? init.body : '');

function ollama(reply: () => Response) {
  const fn = vi.fn<(url: string | URL, init?: RequestInit) => Promise<Response>>(async (url) =>
    String(url).endsWith('/api/chat') ? reply() : new Response('{}', { status: 404 }),
  );
  vi.stubGlobal('fetch', fn);
  return fn;
}

beforeEach(() => {
  window.localStorage.setItem('callback:space', 'sample');
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: { request: async () => {} },
  });
  disconnectLocal();
});

describe('VacancyPage', () => {
  it('shows the verdict, requirements and company for a sample vacancy', async () => {
    const { user } = await renderApp('/vacancies/v-alfa');
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Junior Data Analyst' }),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText('86')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Стоит откликнуться' })).toBeInTheDocument();
    expect(
      screen.getByText('Отвечает на 41 из 52 откликов пользователей Callback'),
    ).toBeInTheDocument();
    expect(screen.getByText('5 из 8 есть')).toBeInTheDocument();
    const reqs = screen
      .getByRole('heading', { name: 'Требования' })
      .closest('section, div')!.parentElement!;
    expect(within(reqs).getAllByText('Есть в резюме')).toHaveLength(5);
    expect(within(reqs).getAllByText('Нет в резюме')).toHaveLength(3);
    expect(screen.getByText('Готовить отчёты для команд продукта')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Подготовить отклик' })).toHaveAttribute(
      'href',
      expect.stringContaining('/adapt/v-alfa'),
    );
    await user.click(screen.getByRole('button', { name: 'Сохранено' }));
    await expect(screen.findByRole('button', { name: 'Сохранить' })).resolves.toBeInTheDocument();
  });

  it('says when the vacancy is gone', async () => {
    await renderApp('/vacancies/nope');
    await expect(screen.findByText('Вакансия не найдена')).resolves.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'К вакансиям' })).toBeInTheDocument();
  });

  it('lets the model check a quick vacancy and updates the score', async () => {
    connectLocal('http://localhost:11434', 'llama3.1:8b');
    let answer!: (r: Response) => void;
    const fetch = ollama(
      () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }) as unknown as Response,
    );
    const view = await renderApp('/vacancies');
    const v = await vacanciesApi.add(TEXT);
    await view.router.navigate({ to: `/vacancies/${v.id}` });
    await expect(
      screen.findByText(/Модель разбирает вакансию и сверяет требования с резюме/),
    ).resolves.toBeInTheDocument();
    expect(screen.queryByText(/Для этого нужна модель/)).not.toBeInTheDocument();
    await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    const body = JSON.parse(bodyOf(fetch.mock.calls[0][1]));
    expect(body.messages[1].content).toContain('ВАКАНСИЯ:\nАналитик данных в маркетплейс');
    expect(body.messages[1].content).toContain('Должность: Junior аналитик данных');
    expect(body.messages[1].content).not.toContain('v.dodonov@mail.ru');
    answer(Response.json({ message: { content: JSON.stringify(ANALYSIS) } }));
    await expect(screen.findByText('Писал запросы к базе')).resolves.toBeInTheDocument();
    expect(screen.getByText('80')).toBeInTheDocument();
    expect(screen.queryByText('быстрая оценка')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Аналитик данных' })).toBeInTheDocument();
    expect(screen.getByText('Считать метрики маркетплейса')).toBeInTheDocument();
    expect(screen.getAllByText(/Казань, удалённо/).length).toBeGreaterThan(0);
  });

  it('keeps the quick score and offers a retry when the model fails', async () => {
    connectLocal('http://localhost:11434', 'llama3.1:8b');
    const fetch = ollama(() => new Response('boom', { status: 500 }));
    const view = await renderApp('/vacancies');
    const v = await vacanciesApi.add(`${TEXT}\n- Excel`);
    await view.router.navigate({ to: `/vacancies/${v.id}` });
    const line = await screen.findByText(/Модель не разобрала вакансию/);
    expect(screen.getByText('быстрая оценка')).toBeInTheDocument();
    fetch.mockImplementation(async () =>
      Response.json({ message: { content: JSON.stringify(ANALYSIS) } }),
    );
    await view.user.click(
      within(line.closest('[role=alert]')!).getByRole('button', { name: 'Повторить' }),
    );
    await waitFor(() => expect(screen.queryByText('быстрая оценка')).not.toBeInTheDocument());
    expect(screen.getByText('80')).toBeInTheDocument();
  });
});
