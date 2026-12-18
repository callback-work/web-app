import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import '@/app/i18n';
import { ApiError } from '@/shared/api/client';
import { toastQueue } from '@/shared/ui';
import type { Resume, Vacancy } from '@/shared/model/types';
import { generatePackage } from './generate';
import { startGenerate, stopGenerate, useRun } from './run';
import { adaptationStore, getSession, saveSession } from './store';
import { partial } from '@/test/partial';

vi.mock(import('./generate'), () => ({ generatePackage: vi.fn<typeof generatePackage>() }));
const gen = vi.mocked(generatePackage);

const V = partial<Vacancy>({ id: 'v1', company: 'Альфа Лаб' });
const R = partial<Resume>({ id: 'r1' });
const MADE = { edits: [], dropped: [], texts: { cover: 'Письмо', message: '', about: '', qa: [] } };

beforeEach(() => {
  gen.mockReset();
  adaptationStore.set({ sessions: {}, used: 0, month: '' });
  window.location.hash = '';
  for (const x of toastQueue.toasts) {
    toastQueue.close(x.key);
  }
});

describe('startGenerate', () => {
  it('saves the package and moves on from the generate screen', async () => {
    window.location.hash = '#/adapt/v1/generate';
    saveSession({ ...getSession('v1', 'r1'), answers: { SQL: { kind: 'no' } } });
    let progress!: (p: { step: number; edits: number }) => void;
    let finish!: (x: typeof MADE) => void;
    gen.mockImplementation(async (_, __, ___, opts) => {
      progress = opts!.onProgress!;
      return new Promise((resolve) => {
        finish = resolve;
      });
    });
    const { result } = renderHook(() => useRun('v1'));
    act(() => startGenerate(V, R, 'local'));
    expect(result.current).toStrictEqual({ step: 0, edits: 0 });
    expect(gen.mock.calls[0][2].answers).toStrictEqual({ SQL: { kind: 'no' } });
    expect(gen.mock.calls[0][3]).toMatchObject({ via: 'local', signal: expect.any(AbortSignal) });
    act(() => progress({ step: 2, edits: 3 }));
    await waitFor(() => expect(result.current).toStrictEqual({ step: 2, edits: 3 }));
    finish(MADE);
    await waitFor(() => expect(result.current).toBeUndefined());
    expect(adaptationStore.get().sessions.v1).toMatchObject({
      answers: { SQL: { kind: 'no' } },
      texts: { cover: 'Письмо' },
      ahead: false,
      generatedAt: expect.any(String),
    });
    expect(window.location.hash).toBe('#/adapt/v1/package');
  });

  it('shows a toast when the user went elsewhere', async () => {
    window.location.hash = '#/today';
    gen.mockResolvedValueOnce(MADE);
    act(() => startGenerate(V, R));
    await waitFor(() =>
      expect(toastQueue.toasts[0]?.content.text).toBe('Пакет отклика в компанию Альфа Лаб готов'),
    );
    expect(window.location.hash).toBe('#/today');
    toastQueue.toasts[0].content.action!.onClick();
    expect(window.location.hash).toBe('#/adapt/v1/package');
  });

  it('runs once per vacancy at a time', () => {
    gen.mockReturnValue(new Promise(() => {}));
    act(() => startGenerate(V, R));
    act(() => startGenerate(V, R));
    expect(gen).toHaveBeenCalledOnce();
    act(() => stopGenerate('v1'));
  });

  it('keeps the error code and the step on failure', async () => {
    gen.mockImplementationOnce(async (_, __, ___, opts) => {
      opts!.onProgress!({ step: 1, edits: 0 });
      throw new ApiError('timeout');
    });
    const { result } = renderHook(() => useRun('v1'));
    act(() => startGenerate(V, R));
    await waitFor(() =>
      expect(result.current).toStrictEqual({ step: 1, edits: 0, error: 'timeout' }),
    );
    gen.mockRejectedValueOnce(new Error('boom'));
    act(() => startGenerate(V, R));
    await waitFor(() =>
      expect(result.current).toStrictEqual({ step: 0, edits: 0, error: 'server' }),
    );
    expect(adaptationStore.get().sessions.v1).toBeUndefined();
  });

  it('stops quietly', async () => {
    gen.mockImplementationOnce(
      async (_, __, ___, opts) =>
        new Promise((_resolve, reject) => {
          opts!.signal!.addEventListener('abort', () => reject(new ApiError('timeout')));
        }),
    );
    const { result } = renderHook(() => useRun('v1'));
    act(() => startGenerate(V, R));
    const signal = gen.mock.calls[0][3]!.signal!;
    act(() => stopGenerate('v1'));
    expect(signal.aborted).toBe(true);
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
    expect(result.current).toBeUndefined();
    gen.mockResolvedValueOnce(MADE);
    act(() => startGenerate(V, R));
    expect(gen).toHaveBeenCalledTimes(2);
  });
});
