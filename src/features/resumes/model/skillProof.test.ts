import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createElement } from 'react';
import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Resume } from '@/shared/model/types';
import { readStored } from '@/shared/lib/storage';
import { ask } from '@/features/models/model/llm';
import { connectLocal } from '@/features/models/model/store';
import { proveSkills, useSkillProof } from './skillProof';

vi.mock(import('@/features/models/model/llm'), () => ({ ask: vi.fn<typeof ask>() as typeof ask }));
const askMock = vi.mocked(ask);
const reply = (data: unknown) =>
  askMock.mockResolvedValueOnce({ data, model: 'm', ref: 'local:m', local: true });

const LINES = ['Наставлял двух джунов;', 'Настроил тесты.', 'Собирал отчёты'];

beforeEach(() => askMock.mockReset());

describe('proveSkills', () => {
  it('numbers the lines and maps the reply back to skills', async () => {
    reply({
      skills: [
        { skill: 'mentoring', status: 'shown', line: 1 },
        { skill: 'Jest', status: 'vague', line: 2 },
        { skill: 'Docker', status: 'none', line: -1 },
        { skill: 'Kafka', status: 'shown', line: 3 },
        { skill: 'Vitest', status: 'maybe', line: 2 },
        { skill: 'Figma', status: 'shown', line: 99 },
      ],
    });
    const proofs = await proveSkills(
      LINES,
      ['Mentoring', 'Jest', 'Docker', 'Vitest', 'Figma'],
      'Иван Петров',
    );
    expect(proofs).toStrictEqual({
      Mentoring: { status: 'shown', line: 'Наставлял двух джунов' },
      Jest: { status: 'vague', line: 'Настроил тесты' },
      Docker: { status: 'none' },
      Figma: { status: 'none' },
    });
    const a = askMock.mock.calls[0][0];
    expect(a.prompt).toBe(
      'СТРОКИ:\n1. Наставлял двух джунов;\n2. Настроил тесты.\n3. Собирал отчёты\n\nНАВЫКИ:\nMentoring\nJest\nDocker\nVitest\nFigma',
    );
    expect(a).toMatchObject({
      task: 'analyze',
      maxTokens: 600,
      name: 'Иван Петров',
      log: { kind: 'skills' },
    });
  });

  it.each([[null], [{}], [{ skills: 'нет' }], [{ skills: [null, { skill: 5 }] }]])(
    'returns no proofs for a broken reply %j',
    async (data) => {
      reply(data);
      await expect(proveSkills(LINES, ['Jest'])).resolves.toStrictEqual({});
    },
  );
});

describe('useSkillProof', () => {
  const R: Resume = {
    id: 'r1',
    title: 'CV',
    fileName: 'cv',
    updatedAt: '2026-01-01',
    main: true,
    name: 'Иван',
    role: 'Разработчик',
    city: '',
    email: '',
    experience: [
      {
        company: 'Альфа',
        role: 'Разработчик',
        from: '2025-01-01',
        bullets: ['Писал интерфейсы на React', 'Настроил тесты'],
      },
    ],
    skills: ['Jest', 'React'],
    education: '',
    doubts: [],
  };
  const wrap = () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    function Wrapper({ children }: { children: ReactNode }) {
      return createElement(QueryClientProvider, { client }, children);
    }
    return Wrapper;
  };

  it('does not ask without a model', () => {
    const { result } = renderHook(() => useSkillProof(R, true), { wrapper: wrap() });
    expect(result.current).toMatchObject({ proofs: undefined, checking: false, failed: false });
    expect(askMock).not.toHaveBeenCalled();
  });

  it('asks only for unnamed skills and keeps the answer', async () => {
    connectLocal('http://localhost:11434', 'llama');
    reply({ skills: [{ skill: 'Jest', status: 'vague', line: 4 }] });
    const { result } = renderHook(() => useSkillProof(R, true), { wrapper: wrap() });
    await waitFor(() =>
      expect(result.current.proofs).toStrictEqual({
        Jest: { status: 'vague', line: 'Настроил тесты' },
      }),
    );
    expect(askMock.mock.calls[0][0].prompt).toContain('НАВЫКИ:\nJest');
    expect(askMock.mock.calls[0][0].prompt.endsWith('НАВЫКИ:\nJest')).toBe(true);
    expect(readStored<Record<string, unknown>>('skillProof', {}).r1).toMatchObject({
      proofs: { Jest: { status: 'vague' } },
    });

    const again = renderHook(() => useSkillProof(R, true), { wrapper: wrap() });
    await waitFor(() =>
      expect(again.result.current.proofs).toStrictEqual({
        Jest: { status: 'vague', line: 'Настроил тесты' },
      }),
    );
    expect(askMock).toHaveBeenCalledOnce();
  });

  it('reports a failed check', async () => {
    connectLocal('http://localhost:11434', 'llama');
    askMock.mockRejectedValueOnce(new Error('down'));
    const { result } = renderHook(() => useSkillProof({ ...R, id: 'r2' }, true), {
      wrapper: wrap(),
    });
    await waitFor(() => expect(result.current.failed).toBe(true));
  });
});
