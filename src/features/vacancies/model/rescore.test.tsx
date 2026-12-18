import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@/app/i18n';
import { db } from '@/shared/api/db';
import type { Resume, Vacancy } from '@/shared/model/types';
import { ask } from '@/features/models/model/llm';
import { connectLocal } from '@/features/models/model/store';
import { scoredKey } from '../api/vacancies.api';
import { retryRescore, stopRescore, useRescore, useRescoreAll } from './rescore';

vi.mock(import('@/features/models/model/llm'), () => ({ ask: vi.fn<typeof ask<any>>() }));
const askMock = vi.mocked(ask);

const resume = (p: Partial<Resume> = {}): Resume => ({
  id: 'r1',
  title: 'Основное',
  fileName: 'cv',
  updatedAt: '2026-01-01',
  main: true,
  name: 'Иван',
  role: 'Аналитик',
  city: '',
  email: '',
  experience: [],
  skills: ['SQL'],
  education: '',
  doubts: [],
  ...p,
});
const vac = (id: string, r: Resume, p: Partial<Vacancy> = {}): Vacancy => ({
  id,
  company: 'Альфа',
  title: 'Аналитик',
  city: '',
  format: 'office',
  source: 'hh',
  score: 50,
  matched: [],
  gaps: [{ text: 'SQL' }],
  requirements: [],
  duties: [],
  savedAt: new Date().toISOString(),
  postedAt: new Date().toISOString(),
  quick: true,
  scoredWith: scoredKey(r),
  text: 'Требования:\n- SQL',
  ...p,
});
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);
const answer = { title: 'Аналитик', requirements: [{ text: 'SQL', must: true, have: 'yes' }] };

beforeEach(() => {
  db.resumes.length = 0;
  db.vacancies.length = 0;
  askMock.mockReset();
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: { request: async (_: string, __: object, run: () => Promise<void>) => run() },
  });
});

describe('useRescoreAll', () => {
  it('does nothing without a model', async () => {
    const r = resume();
    db.resumes.push(r);
    db.vacancies.push(vac('v1', r));
    renderHook(() => useRescoreAll(), { wrapper });
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
    expect(askMock).not.toHaveBeenCalled();
  });

  it('asks the model for quick vacancies of the main resume and reports progress', async () => {
    connectLocal('http://localhost:11434', 'llama');
    const r = resume();
    db.resumes.push(r);
    db.vacancies.push(
      vac('v1', r, { score: 80 }),
      vac('v2', r),
      vac('done', r, { quick: false }),
      vac('hidden', r, { hidden: true }),
      vac('closed', r, { closed: true }),
    );
    askMock.mockResolvedValue({ data: answer, model: 'm', ref: 'local:llama', local: true });
    const { result } = renderHook(
      () => {
        useRescoreAll();
        return useRescore();
      },
      { wrapper },
    );
    await waitFor(() => expect(result.current?.finished).toBe(true), { timeout: 6000 });
    expect(result.current).toMatchObject({
      key: scoredKey(r),
      title: 'Основное',
      total: 2,
      done: 2,
      running: false,
    });
    expect(askMock).toHaveBeenCalledTimes(2);
    expect(
      db.vacancies
        .filter((v) => !v.quick)
        .map((v) => v.id)
        .toSorted((a, b) => a.localeCompare(b)),
    ).toStrictEqual(['done', 'v1', 'v2']);
    expect(db.vacancies.find((v) => v.id === 'v1')?.score).toBe(100);
  }, 10_000);

  it('stops on a model failure and can be retried or stopped', async () => {
    connectLocal('http://localhost:11434', 'llama');
    const r = resume({ id: 'r2', skills: ['Python'] });
    db.resumes.push(r);
    db.vacancies.push(vac('v1', r), vac('v2', r));
    askMock.mockRejectedValue(new Error('down'));
    const { result } = renderHook(
      () => {
        useRescoreAll();
        return useRescore();
      },
      { wrapper },
    );
    await waitFor(() => expect(result.current?.failed).toBe(true), { timeout: 6000 });
    expect(result.current).toMatchObject({ key: scoredKey(r), total: 2, done: 0, running: false });
    expect(askMock).toHaveBeenCalledOnce();
    act(() => stopRescore());
    expect(result.current).toMatchObject({ stopped: true, running: false });
    askMock.mockResolvedValue({ data: answer, model: 'm', ref: 'local:llama', local: true });
    act(() => retryRescore());
    await waitFor(() => expect(result.current?.finished).toBe(true), { timeout: 3000 });
    expect(result.current?.done).toBe(2);
  }, 12_000);
});
