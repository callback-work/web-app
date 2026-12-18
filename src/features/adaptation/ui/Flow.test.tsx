import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '@/test/app';
import { db } from '@/shared/api/db';
import { connectLocal, disconnectLocal } from '@/features/models/model/store';
import { adaptationStore } from '../model/store';

const RAW = {
  edits: [
    {
      section: 'experience',
      line: 1,
      job: 0,
      answer: 0,
      after: 'Писал SQL-запросы к базе',
      tell: 'Расскажите, какие запросы писали и для кого.',
    },
    {
      section: 'experience',
      line: 0,
      job: 2,
      answer: 1,
      after: 'Считал A/B тест для лендинга на учебном проекте',
      tell: '',
    },
    {
      section: 'experience',
      line: 2,
      job: 0,
      answer: 0,
      after: 'Руководил отделом и ускорил отчёты на 40%',
      tell: '',
    },
  ],
  skills: ['SQL', 'Python', 'Power BI'],
  cover:
    'Здравствуйте! Меня заинтересовала вакансия Junior Data Analyst. Писал запросы к базе и собирал отчёты в Power BI.',
  message: 'Здравствуйте! Откликнулся на Junior Data Analyst, готов рассказать о проектах.',
  about: 'Junior аналитик данных: SQL, Python, Power BI.',
  qa: [{ q: 'Почему вы хотите работать у нас?', a: 'Хочу расти как аналитик.' }],
};

const stream = (content: string) =>
  new Response(
    `${JSON.stringify({ message: { content: content.slice(0, 20) } })}\n${JSON.stringify({ message: { content: content.slice(20) } })}\n${JSON.stringify({ done: true })}\n`,
  );

const sentFor = (vacancyId: string) =>
  db.applications.find((a) => a.vacancyId === vacancyId && a.status === 'sent');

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
  adaptationStore.set({ sessions: {}, used: 0, month: new Date().toISOString().slice(0, 7) });
  connectLocal('http://localhost:11434', 'llama3.1:8b');
});

describe('adaptation flow', () => {
  it('goes from the vacancy through questions and generation to export', async () => {
    const fetch = ollama(() => stream(JSON.stringify(RAW)));
    const { user, router } = await renderApp('/adapt/v-alfa');
    await expect(
      screen.findByRole('heading', { name: 'Отклик в компании Альфа Лаб' }),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText('Совпадают 5 из 8 требований')).toBeInTheDocument();
    expect(screen.getByText('Спросим про 3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Далее' }));

    await expect(
      screen.findByRole('heading', { name: 'Был ли у вас опыт: A/B тесты?' }),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText('Вопрос 1 из 3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Да, было' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить и дальше' }));
    expect(screen.getByText('Напишите хотя бы пару слов')).toBeInTheDocument();
    await user.type(
      screen.getByLabelText('Коротко: где и что делали'),
      'Считал A/B тест для лендинга на учебном проекте',
    );
    await user.click(screen.getByRole('button', { name: 'Сохранить и дальше' }));
    await expect(
      screen.findByRole('heading', { name: 'Был ли у вас опыт: Tableau?' }),
    ).resolves.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Нет такого опыта' }));
    await expect(screen.findByText('Вопрос 3 из 3')).resolves.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Пропустить' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/adapt/v-alfa/package'), {
      timeout: 3000,
    });
    const sent = JSON.parse(bodyOf(fetch.mock.calls[0][1]));
    expect(sent.stream).toBe(true);
    expect(sent.messages[1].content).toContain(
      '[1] Был ли опыт: A/B тесты? — Считал A/B тест для лендинга на учебном проекте',
    );
    expect(sent.messages[1].content).toContain('Опыта нет: Tableau.');
    expect(sent.messages[1].content).not.toContain('Додонов');

    await expect(screen.findByText('Правка 1 из 3')).resolves.toBeInTheDocument();
    expect(
      screen.getByText('Отчёт честности: 3 правки, все из резюме и ваших ответов'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Писал SQL-запросы к базе').length).toBeGreaterThan(0);
    expect(screen.getByText('Расскажите, какие запросы писали и для кого.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Убрали 1 правку' }));
    const dropped = await screen.findByRole('dialog', {
      name: 'Что модель придумала, а мы убрали',
    });
    expect(within(dropped).getByText('Число «40%» не встречается в резюме')).toBeInTheDocument();
    await user.click(within(dropped).getAllByRole('button', { name: 'Закрыть' }).at(-1)!);

    await user.click(screen.getByRole('button', { name: 'Оставить' }));
    await expect(screen.findByText('Правка 2 из 3')).resolves.toBeInTheDocument();
    expect(screen.getByText('Новая строка')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Вернуть как было' }));
    expect(adaptationStore.get().sessions['v-alfa'].edits.map((e) => e.state)).toStrictEqual([
      'kept',
      'reverted',
      'pending',
    ]);

    await user.click(screen.getByRole('tab', { name: 'Сопроводительное' }));
    await expect(
      screen.findByText(/Меня заинтересовала вакансия Junior Data Analyst/),
    ).resolves.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Ответы работодателю' }));
    await expect(screen.findByText('Хочу расти как аналитик.')).resolves.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Забрать пакет' }));
    const exp = await screen.findByRole('dialog', { name: 'Забрать пакет' });
    expect(exp).toHaveTextContent('2 правки в резюме, у каждой есть источник: всё из резюме.');
    expect(exp).toHaveTextContent('Вы отменили 1.');
    expect(exp).toHaveTextContent('Проверка не пропустила 1 правку модели без источника.');
    await user.click(within(exp).getByRole('button', { name: 'Отклик отправлен' }));
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/tracker\//));
    await expect(
      screen.findByText('Отклик в компании Альфа Лаб в трекере'),
    ).resolves.toBeInTheDocument();
    const app = sentFor('v-alfa')!;
    expect(router.state.location.pathname).toBe(`/tracker/${app.id}`);
    expect(db.vacancies.find((v) => v.id === 'v-alfa')?.applicationId).toBe(app.id);
    expect(adaptationStore.get().sessions['v-alfa'].exportedAt).toMatch(/\S/);
  }, 20_000);

  it('shows a failure with retry and another model', async () => {
    const fetch = ollama(() => new Response('model crashed', { status: 500 }));
    const { user, router } = await renderApp('/adapt/v-fintech/generate');
    await expect(
      screen.findByRole('heading', { name: 'Пакет не собрался' }),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText(/Модель не собрала пакет/)).toBeInTheDocument();
    fetch.mockImplementation(async () => stream(JSON.stringify({ ...RAW, edits: [] })));
    await user.click(screen.getByRole('button', { name: 'Другая модель' }));
    const pick = await screen.findByRole('dialog', { name: 'Другая модель' });
    expect(
      within(pick).getByRole('radio', { name: /На этом компьютере, llama3\.1:8b/ }),
    ).toBeChecked();
    await user.click(within(pick).getByRole('button', { name: 'Повторить на этой модели' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/adapt/v-fintech/package'), {
      timeout: 3000,
    });
    await expect(screen.findByText(/Отчёт честности/)).resolves.toBeInTheDocument();
  }, 10_000);

  it('asks to connect a model before generating', async () => {
    disconnectLocal();
    const fetch = ollama(() => stream('{}'));
    await renderApp('/adapt/v-north/generate');
    await expect(
      screen.findByText(
        'Для этого нужна модель: свой ключ провайдера или модель на этом компьютере.',
      ),
    ).resolves.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Подключить' })).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });
});
