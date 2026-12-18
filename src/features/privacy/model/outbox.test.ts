import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { readStored } from '@/shared/lib/storage';
import { modelsStore } from '@/features/models/model/store';
import type { ModelsState } from '@/features/models/model/store';
import { anonymize, logSend, modelTarget, outbox, useOutbox } from './outbox';
import type { OutEntry } from './outbox';

const NOW = new Date('2026-12-18T10:00:00Z');
const DAY = 86_400_000;
const entry = (id: string, daysAgo: number): OutEntry => ({
  id,
  at: new Date(NOW.getTime() - daysAgo * DAY).toISOString(),
  kind: 'adapt',
  to: { name: 'X' },
  removed: [],
  sent: '',
});

afterEach(() => {
  vi.useRealTimers();
});

describe('logSend', () => {
  it('prepends an entry and forgets entries older than 90 days', () => {
    vi.useFakeTimers({ now: NOW });
    outbox.set({ list: [entry('fresh', 10), entry('old', 91)] });
    const { result } = renderHook(() => useOutbox((s) => s.list));
    act(() =>
      logSend({
        kind: 'analyze',
        to: { name: 'Anthropic', model: 'Haiku', via: 'key' },
        removed: ['email'],
        sent: 'text',
        vars: { company: 'Альфа' },
      }),
    );
    expect(result.current.map((e) => e.id).slice(1)).toStrictEqual(['fresh']);
    expect(result.current[0]).toMatchObject({
      kind: 'analyze',
      at: NOW.toISOString(),
      sent: 'text',
      vars: { company: 'Альфа' },
    });
    expect(result.current[0].id).toMatch(new RegExp(`^${NOW.getTime()}`));
    expect(readStored<{ list: OutEntry[] }>('outbox', { list: [] }).list).toHaveLength(2);
  });
});

describe('anonymize', () => {
  it('removes contacts and the name', () => {
    const r = anonymize(
      'Пишите на ivan.petrov@mail.ru или +7 (912) 345-67-89, t.me/ivanp. Иван Петров',
      'Иван Петров',
    );
    expect(r.text).toBe('Пишите на [почта] или [телефон], [ссылка]. [имя]');
    expect(r.removed).toStrictEqual(['email', 'phone', 'links', 'name']);
  });

  it('handles other phone and link formats', () => {
    expect(anonymize('Звоните 8 912 345 67 89').text).toBe('Звоните [телефон]');
    expect(anonymize('Код: https://github.com/ivan/repo и linkedin.com/in/ivan').text).toBe(
      'Код: [ссылка] и [ссылка]',
    );
  });

  it('keeps text without personal data and ignores short name parts', () => {
    expect(anonymize('Опыт SQL три года', 'Ли Ян')).toStrictEqual({
      text: 'Опыт SQL три года',
      removed: [],
    });
  });
});

describe('modelTarget', () => {
  const set = (p: Partial<ModelsState>) =>
    modelsStore.set({ mode: 'keys', keys: [], tasks: {}, fallback: [], autoSwitch: false, ...p });

  it('is null without a model or for a local one', () => {
    set({});
    expect(modelTarget('adapt')).toBeNull();
    set({ mode: 'local', local: { url: 'http://localhost:11434', model: 'qwen' } });
    expect(modelTarget('adapt')).toBeNull();
  });

  it('names the provider and model of the key', () => {
    set({
      keys: [
        {
          id: 'k1',
          provider: 'anthropic',
          masked: '',
          status: 'ok',
          models: [
            { id: 'claude-haiku', name: 'Claude Haiku' },
            { id: 'claude-sonnet', name: 'Claude Sonnet' },
          ],
        },
      ],
    });
    expect(modelTarget('analyze')).toStrictEqual({
      name: 'Anthropic',
      model: 'Claude Haiku',
      via: 'key',
    });
    expect(modelTarget('adapt')).toStrictEqual({
      name: 'Anthropic',
      model: 'Claude Sonnet',
      via: 'key',
    });
  });

  it('falls back to the raw model id', () => {
    set({
      keys: [{ id: 'k1', provider: 'openai', masked: '', status: 'ok', models: [] }],
      tasks: { mail: 'key:k1:gpt-x:latest' },
    });
    expect(modelTarget('mail')).toStrictEqual({
      name: 'OpenAI',
      model: 'gpt-x:latest',
      via: 'key',
    });
  });
});
