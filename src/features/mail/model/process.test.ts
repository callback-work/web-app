import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Application, Resume } from '@/shared/model/types';
import { db } from '@/shared/api/db';
import { correctionsStore } from '@/features/tracker/model/corrections';
import type { Ask, Answer } from '@/features/models/model/llm';
import type { TaskId } from '@/features/models/model/store';
import type { Letter } from './helper';

const ask = vi.fn<(a: Ask) => Promise<Answer<unknown>>>();
const routeFor = vi.fn<(task: TaskId) => string | null>(() => null);
vi.mock(import('@/features/models/model/llm'), () => ({
  ask: async <T>(a: Ask) => ask(a) as Promise<Answer<T>>,
}));
vi.mock(import('@/features/models/model/store'), () => ({
  routeFor: (t: TaskId) => routeFor(t),
}));

const { processLetters } = await import('./process');
const { reviewStore } = await import('./review');

const letter = (id: string, text: string, p: Partial<Letter> = {}): Letter => ({
  id,
  from: { name: 'Ирина', address: 'hr@alfa.example' },
  subject: 'Ваш отклик',
  text,
  ...p,
});
const app = (company: string): Application => ({
  id: `app-${company}`,
  company,
  title: 'Аналитик',
  city: '',
  source: 'site',
  status: 'sent',
  archived: false,
  history: [],
});
const partialResume = (p: Partial<Resume>) => p as Resume;
const answer = (data: Record<string, unknown>) => ({ data, model: 'm', ref: 'r', local: false });

beforeEach(() => {
  ask.mockReset();
  routeFor.mockReset().mockReturnValue(null);
  db.applications = [];
  db.resumes = [];
  reviewStore.set({ items: [] });
  correctionsStore.set({ list: [] });
});

describe('processLetters', () => {
  it('sends unsure rule readings to review and reports each step', async () => {
    const steps: unknown[] = [];
    const out = await processLetters(
      [
        letter('a', 'Приглашаем вас на собеседование, выберите удобное время.'),
        letter('b', 'Купите пиццу со скидкой', { subject: 'Акция' }),
      ],
      (s) => steps.push(s),
    );
    expect(out).toStrictEqual({ read: 2, apps: [], review: 1 });
    expect(steps).toStrictEqual([{ review: true }, {}]);
    expect(reviewStore.get().items).toStrictEqual([
      expect.objectContaining({
        id: 'a',
        letterId: 'a',
        company: 'Ирина',
        status: 'invited',
        from: 'hr@alfa.example',
        subject: 'Ваш отклик',
      }),
    ]);
  });

  it('skips letters it has already seen', async () => {
    await processLetters([letter('seen-1', 'Приглашаем вас на собеседование.')]);
    reviewStore.set({ items: [] });
    const steps: unknown[] = [];
    const out = await processLetters([letter('seen-1', 'Приглашаем вас на собеседование.')], (s) =>
      steps.push(s),
    );
    expect(out).toStrictEqual({ read: 1, apps: [], review: 0 });
    expect(steps).toStrictEqual([{}]);
    expect(reviewStore.get().items).toStrictEqual([]);
  });

  it('updates the tracker when the model is sure and names the main resume', async () => {
    routeFor.mockReturnValue('key:k1:m');
    db.applications = [app('Альфа Лаб')];
    db.resumes = [
      partialResume({ id: 'r1', name: 'Другая', main: false }),
      partialResume({ id: 'r2', name: 'Анна', main: true }),
    ];
    ask.mockResolvedValue(
      answer({
        company: 'Альфа Лаб',
        role: '',
        status: 'invited',
        quote: 'Приглашаем',
        confidence: 0.9,
      }),
    );
    const steps: unknown[] = [];
    const out = await processLetters(
      [letter('m1', 'Альфа Лаб приглашает вас на собеседование')],
      (s) => steps.push(s),
    );
    expect(out.apps).toStrictEqual(['app-Альфа Лаб']);
    expect(steps).toStrictEqual([{ app: 'app-Альфа Лаб' }]);
    expect(ask.mock.calls[0][0].name).toBe('Анна');
    expect(db.applications[0]).toMatchObject({ status: 'invited' });
    expect(db.applications[0].history.at(-1)).toMatchObject({
      source: 'mail',
      quote: 'Приглашаем',
      letterId: 'm1',
      checked: false,
    });
  });

  it('counts one application once even from several letters', async () => {
    routeFor.mockReturnValue('key:k1:m');
    db.applications = [app('Альфа Лаб')];
    ask
      .mockResolvedValueOnce(
        answer({ company: 'Альфа Лаб', role: '', status: 'viewed', quote: 'q', confidence: 0.9 }),
      )
      .mockResolvedValueOnce(
        answer({ company: 'Альфа Лаб', role: '', status: 'invited', quote: 'q', confidence: 0.9 }),
      );
    const out = await processLetters([
      letter('d1', 'Альфа Лаб: отклик'),
      letter('d2', 'Альфа Лаб: собеседование'),
    ]);
    expect(out.apps).toStrictEqual(['app-Альфа Лаб']);
  });

  it('sends sure readings without a company to review', async () => {
    routeFor.mockReturnValue('key:k1:m');
    ask.mockResolvedValue(
      answer({ company: '', role: 'Аналитик', status: 'offer', quote: '', confidence: 0.99 }),
    );
    const out = await processLetters([
      letter('n1', 'Предлагаем вам позицию', { from: { address: 'hr@alfa.example' } }),
    ]);
    expect(out.review).toBe(1);
    expect(reviewStore.get().items[0]).toMatchObject({
      company: 'hr@alfa.example',
      role: 'Аналитик',
      quote: 'Ваш отклик',
      status: 'offer',
    });
  });

  it('falls back to rules when the model fails', async () => {
    routeFor.mockReturnValue('key:k1:m');
    ask.mockRejectedValue(new Error('limit'));
    const out = await processLetters([letter('f1', 'К сожалению, мы выбрали другого кандидата.')]);
    expect(out.review).toBe(1);
    expect(reviewStore.get().items[0].status).toBe('rejected');
  });

  it('applies a saved correction rule with high confidence', async () => {
    db.applications = [app('Альфа Лаб')];
    correctionsStore.set({
      list: [
        {
          at: '2025-01-01T00:00:00.000Z',
          company: 'Альфа Лаб',
          was: 'viewed',
          now: 'test_task',
          quote: 'Посмотрите наш кейс до пятницы',
        },
      ],
    });
    const out = await processLetters([
      letter('c1', 'Альфа Лаб: отклик получен. Посмотрите наш кейс до пятницы!'),
    ]);
    expect(out.apps).toStrictEqual(['app-Альфа Лаб']);
    expect(db.applications[0].status).toBe('test_task');
  });

  it('ignores letters a model reads as none', async () => {
    routeFor.mockReturnValue('key:k1:m');
    ask.mockResolvedValue(
      answer({ company: 'X', role: '', status: 'none', quote: '', confidence: 1 }),
    );
    const steps: unknown[] = [];
    await expect(
      processLetters([letter('z1', 'Ваше резюме в подборке')], (s) => steps.push(s)),
    ).resolves.toStrictEqual({ read: 1, apps: [], review: 0 });
    expect(steps).toStrictEqual([{}]);
  });
});
