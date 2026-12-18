import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '@/test/app';
import { db } from '@/shared/api/db';
import { connectLocal, disconnectLocal } from '@/features/models/model/store';

const card = (title: string) =>
  screen.getByRole('heading', { name: title }).closest('section, article, [class*=card], div')!
    .parentElement!;

beforeEach(() => {
  window.localStorage.setItem('callback:space', 'sample');
  disconnectLocal();
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: { request: async () => {} },
  });
});

describe('ResumeReviewPage', () => {
  it('shows the parsed blocks, doubts and honesty questions', async () => {
    await renderApp('/resumes/r-main');
    await expect(
      screen.findByRole('heading', { name: 'Проверьте разбор резюме' }),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText(/Callback прочитал «Резюме_Додонов\.pdf»/)).toBeInTheDocument();
    expect(screen.getByText(/Проверьте эти места: Даты стажировки/)).toBeInTheDocument();
    expect(screen.getByText('Аналитик-стажёр, Ритейл Медиа')).toBeInTheDocument();
    expect(screen.getByText('v.dodonov@mail.ru')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'О чём спросят на собеседовании' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Навык не назван').length).toBeGreaterThan(0);
    expect(
      screen.getByText('С моделью Callback найдёт навыки, описанные другими словами.'),
    ).toBeInTheDocument();
  });

  it('makes a secondary resume the main one', async () => {
    const { user } = await renderApp('/resumes/r-product');
    const line = await screen.findByText(
      /Вакансии оцениваются по основному резюме «Аналитик данных»/,
    );
    await user.click(
      within(line.closest('[role=status]')!).getByRole('button', { name: 'Сделать основным' }),
    );
    await expect(
      screen.findByText(/Продуктовый аналитик теперь основное/),
    ).resolves.toBeInTheDocument();
    await waitFor(() => expect(db.resumes.find((r) => r.main)?.id).toBe('r-product'));
    expect(db.resumes.filter((r) => r.main)).toHaveLength(1);
    await waitFor(() =>
      expect(
        screen.queryByText(/Вакансии оцениваются по основному резюме/),
      ).not.toBeInTheDocument(),
    );
  });

  it('asks the model which skills the experience shows', async () => {
    connectLocal('http://localhost:11434', 'llama3.1:8b');
    const fetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            message: {
              content: JSON.stringify({
                skills: [
                  { skill: 'Amplitude', status: 'vague', line: 3 },
                  { skill: 'Excel', status: 'none', line: -1 },
                ],
              }),
            },
          }),
        ),
    );
    vi.stubGlobal('fetch', fetch);
    await renderApp('/resumes/r-product');
    await expect(
      screen.findByText(/Похоже на «Считал воронку заказов», но Amplitude там не назван/),
    ).resolves.toBeInTheDocument();
    expect(
      screen.getByText(/Ни одна строка опыта и проектов не показывает Excel/),
    ).toBeInTheDocument();
    const sent = JSON.parse(
      String((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body),
    );
    expect(sent.messages[1].content).toContain('НАВЫКИ:\nSQL\nAmplitude\nExcel');
  });

  it('adds a skill and saves it', async () => {
    const { user } = await renderApp('/resumes/r-product');
    await screen.findByRole('heading', { name: 'Проверьте разбор резюме' });
    const skills = card('Навыки');
    await user.click(within(skills).getByRole('button', { name: 'Поправить' }));
    await user.type(within(skills).getByLabelText('Добавить навык'), 'Tableau');
    await user.click(within(skills).getByRole('button', { name: 'Добавить навык' }));
    expect(within(skills).getByRole('button', { name: 'Убрать Tableau' })).toBeInTheDocument();
    await user.click(within(skills).getByRole('button', { name: 'Убрать Excel' }));
    await user.click(within(skills).getByRole('button', { name: 'Готово' }));
    await waitFor(
      () =>
        expect(db.resumes.find((r) => r.id === 'r-product')?.skills).toStrictEqual([
          'SQL',
          'Amplitude',
          'Tableau',
        ]),
      { timeout: 3000 },
    );
  });
});
