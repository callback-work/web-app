import { describe, it, expect } from 'vitest';
import type { Application, AppStatus } from '@/shared/model/types';
import { politeness } from './politeness';

const NOW = Date.parse('2026-12-18T12:00:00Z');
const DAY = 86_400_000;
const app = (company: string, statuses: AppStatus[], daysAgo: number): Application => ({
  id: `${company}-${statuses.join(',')}-${daysAgo}`,
  company,
  title: 't',
  city: '',
  source: 'hh',
  status: statuses.at(-1)!,
  archived: false,
  history: statuses.map((status) => ({
    status,
    at: new Date(NOW - daysAgo * DAY).toISOString(),
    source: 'manual',
  })),
});

describe('politeness', () => {
  it('counts answers from my own applications', () => {
    const apps = [
      app('Бета', ['sent', 'invited'], 3),
      app('Бета', ['sent', 'rejected'], 30),
      app('Бета', ['sent'], 20),
      app('Бета', ['sent'], 5),
      app('Бета', ['saved'], 40),
      app('Гамма', ['sent', 'offer'], 2),
    ];
    expect(politeness('Бета', apps, NOW)).toStrictEqual({ answered: 2, total: 3, source: 'mine' });
  });

  it('falls back to Callback users when nothing settled yet', () => {
    expect(politeness('Альфа Лаб', [app('Альфа Лаб', ['sent'], 2)], NOW)).toStrictEqual({
      answered: 41,
      total: 52,
      source: 'users',
    });
  });

  it('returns null without data', () => {
    expect(politeness('Неизвестная', [], NOW)).toBeNull();
  });
});
