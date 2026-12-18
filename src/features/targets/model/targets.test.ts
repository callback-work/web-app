import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createInstance } from 'i18next';
import type { TFunction } from 'i18next';
import { readStored } from '@/shared/lib/storage';
import { targetsI18n } from '../constants/i18n';
import { draftMessage } from './draft';
import {
  addPerson,
  addTarget,
  FOLLOW_UP_DAYS,
  isDue,
  markWritten,
  removePerson,
  removeTarget,
  updatePerson,
  updateTarget,
  useDueTargets,
  useTarget,
  useTargetOf,
  useTargets,
} from './targets';
import type { Person, Target } from './targets';

const NOW = new Date('2026-12-18T10:00:00Z');
const all = () => readStored<{ list: Target[] }>('targets', { list: [] }).list;

beforeEach(() => {
  for (const x of all()) {
    removeTarget(x.id);
  }
});
afterEach(() => {
  vi.useRealTimers();
});

describe('targets store', () => {
  it('adds a trimmed target and persists it', () => {
    const t = addTarget('  Альфа Лаб ', 'dream');
    expect(t).toMatchObject({ company: 'Альфа Лаб', tier: 'dream', people: [] });
    expect(t.id).toMatch(/^t-/);
    expect(all()).toStrictEqual([t]);
  });

  it('updates and removes targets', () => {
    const a = addTarget('A', 'good');
    const b = addTarget('B', 'backup');
    updateTarget(a.id, { note: 'note', tier: 'dream' });
    expect(all().find((x) => x.id === a.id)).toMatchObject({ note: 'note', tier: 'dream' });
    removeTarget(a.id);
    expect(all().map((x) => x.id)).toStrictEqual([b.id]);
  });

  it('manages people', () => {
    const t = addTarget('A', 'good');
    addPerson(t.id, { name: 'Анна', role: 'HR', channel: 'telegram', kind: 'hiring' });
    addPerson('missing', { name: 'X', role: '', channel: 'mail', kind: 'friend' });
    const [p] = all()[0].people;
    expect(p).toMatchObject({ name: 'Анна', role: 'HR' });
    expect(p.id).toMatch(/^p-/);
    updatePerson(t.id, p.id, { role: 'Рекрутер' });
    expect(all()[0].people[0].role).toBe('Рекрутер');
    removePerson(t.id, p.id);
    expect(all()[0].people).toStrictEqual([]);
  });

  it('marks a person written and schedules a follow-up', () => {
    vi.useFakeTimers({ now: NOW });
    const t = addTarget('A', 'good');
    addPerson(t.id, { name: 'Анна', role: '', channel: 'mail', kind: 'hiring' });
    const pid = all()[0].people[0].id;
    markWritten(t.id, pid);
    const x = all()[0];
    expect(x.people[0].writtenAt).toBe(NOW.toISOString());
    expect(new Date(x.nextAt!).getTime() - NOW.getTime()).toBe(FOLLOW_UP_DAYS * 86_400_000);
  });

  it('isDue compares nextAt with now', () => {
    const base: Target = { id: 'x', company: 'A', tier: 'good', people: [], addedAt: '' };
    expect(isDue(base)).toBe(false);
    expect(isDue({ ...base, nextAt: '2026-12-18T09:00:00Z' }, NOW.getTime())).toBe(true);
    expect(isDue({ ...base, nextAt: NOW.toISOString() }, NOW.getTime())).toBe(true);
    expect(isDue({ ...base, nextAt: '2026-12-19T09:00:00Z' }, NOW.getTime())).toBe(false);
  });

  it('hooks follow the store', () => {
    const { result } = renderHook(() => ({
      list: useTargets(),
      of: useTargetOf(' альфа '),
      due: useDueTargets(),
    }));
    expect(result.current.list).toStrictEqual([]);
    let t!: Target;
    act(() => {
      t = addTarget('Альфа', 'dream');
    });
    expect(result.current.list).toHaveLength(1);
    expect(result.current.of?.id).toBe(t.id);
    expect(result.current.due).toStrictEqual([]);
    act(() => updateTarget(t.id, { nextAt: new Date(Date.now() - 1000).toISOString() }));
    expect(result.current.due.map((x) => x.id)).toStrictEqual([t.id]);
    const one = renderHook(() => useTarget(t.id));
    expect(one.result.current?.company).toBe('Альфа');
    act(() => removeTarget(t.id));
    expect(one.result.current).toBeUndefined();
  });
});

describe('draftMessage', () => {
  const i18n = createInstance();
  void i18n.init({
    lng: 'ru',
    resources: { ru: { targets: targetsI18n.ru }, en: { targets: targetsI18n.en } },
    defaultNS: 'targets',
    interpolation: { escapeValue: false },
  });
  const t = i18n.getFixedT('ru', 'targets') as TFunction;
  const person = (p: Partial<Person>): Person => ({
    id: 'p',
    name: 'Анна Петрова',
    role: '',
    channel: 'telegram',
    kind: 'hiring',
    ...p,
  });

  it('writes to a hiring manager with a fact and a job', () => {
    const text = draftMessage(t, person({}), {
      company: 'Альфа',
      role: 'аналитик данных',
      fact: 'Собирал отчёты в Power BI. ',
      job: 'Junior Data Analyst',
    });
    expect(text).toBe(
      'Здравствуйте, Анна!\n\nЯ аналитик данных, смотрю на Альфа. Из последнего: собирал отчёты в Power BI.\n\nВижу у вас вакансию «Junior Data Analyst». Подскажете, кому лучше отправить резюме, или можно вам?\n\nСпасибо!',
    );
  });

  it('keeps acronyms and asks generally without a job', () => {
    const text = draftMessage(t, person({}), {
      company: 'Альфа',
      role: 'аналитик',
      fact: 'SQL каждый день',
    });
    expect(text).toContain('Из последнего: SQL каждый день.');
    expect(text).toContain('Подскажете, бывают ли у вас такие роли');
  });

  it('writes to a friend and collapses blank lines without a fact', () => {
    const text = draftMessage(t, person({ kind: 'friend', name: 'Олег' }), {
      company: 'Бета',
      role: 'аналитик',
    });
    expect(
      text.startsWith('Привет, Олег!\n\nИщу работу: аналитик. В Бета мне было бы очень интересно.'),
    ).toBe(true);
    expect(text).not.toMatch(/\n{3,}/);
  });
});
