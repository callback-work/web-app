import { describe, it, expect } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { Resume } from '@/shared/model/types';
import {
  editLine,
  FORMAT,
  pagesOf,
  period,
  setRelocate,
  translate,
  translit,
  useRelocate,
} from './relocate';

const R: Resume = {
  id: 'r1',
  title: 'Аналитик',
  fileName: 'cv.pdf',
  updatedAt: '2026-01-01',
  main: true,
  name: 'Вячеслав Щукин',
  role: 'Junior аналитик данных',
  city: 'Москва',
  email: 'v@mail.ru',
  experience: [
    {
      company: 'Озеро данных',
      role: 'Аналитик-стажёр',
      from: '2025-06-01',
      bullets: ['Писал запросы к базе', 'Настраивал ETL'],
    },
    { company: 'Acme', role: 'Analyst', from: '2024-01-01', bullets: [] },
  ],
  skills: ['SQL', 'Статистика', 'Визуализация'],
  education: 'НИУ ВШЭ, прикладная математика, 2026',
  doubts: [],
};

describe('translit', () => {
  it('follows the passport rules and keeps case', () => {
    expect(translit('Вячеслав Щукин')).toBe('Viacheslav Shchukin');
    expect(translit('Юлия Ёлкина-Цой')).toBe('Iuliia Elkina-Tsoi');
    expect(translit('Подъезд, ь')).toBe('Podieezd, ');
  });
});

describe('translate', () => {
  it('uses known lines, transliterates companies and marks the rest to do', () => {
    const lines = translate(R, 'en', {});
    const by = Object.fromEntries(lines.map((l) => [l.key, l]));
    expect(by.role).toMatchObject({ text: 'Junior Data Analyst', todo: false, edited: false });
    expect(by.city.text).toBe('Moscow, Russia');
    expect(by['exp0.role'].text).toBe('Analyst Intern');
    expect(by['exp0.company']).toMatchObject({ text: 'Ozero dannykh', todo: false });
    expect(by['exp0.b0'].text).toBe('Wrote SQL queries against the company database');
    expect(by['exp0.b1']).toMatchObject({ text: 'Настраивал ETL', todo: true });
    expect(by['exp1.role']).toMatchObject({ text: 'Analyst', todo: false });
    expect(by.skill0).toMatchObject({ text: 'SQL', todo: false });
    expect(by.skill1.text).toBe('Statistics');
    expect(by.skill2.todo).toBe(true);
    expect(by.education.text).toBe('HSE University, BSc Applied Mathematics, 2026');
  });

  it('applies edits per language and skips empty fields', () => {
    const lines = translate({ ...R, city: ' ' }, 'de', {
      'de:exp0.b1': 'ETL eingerichtet',
      'en:exp0.b1': 'Set up ETL',
    });
    expect(lines.find((l) => l.key === 'exp0.b1')).toMatchObject({
      text: 'ETL eingerichtet',
      todo: false,
      edited: true,
    });
    expect(lines.find((l) => l.key === 'role')?.text).toBe('Junior Datenanalyst');
    expect(lines.some((l) => l.key === 'city')).toBe(false);
  });
});

describe('period and pages', () => {
  it('formats dates per country and language', () => {
    expect(period('2025-06-01', '2025-08-01', 'us', 'en')).toBe('Jun 2025 – Aug 2025');
    expect(period('2025-03-01', undefined, 'de', 'de')).toBe('03/2025 – heute');
    expect(period('2025-03-01', undefined, 'eu', 'de')).toBe('März 2025 – heute');
    expect(period('2025-12-01', undefined, 'remote', 'en')).toBe('Dec 2025 – Present');
  });

  it('counts pages and knows the country formats', () => {
    expect([pagesOf(0), pagesOf(46), pagesOf(47), pagesOf(93)]).toStrictEqual([1, 1, 2, 3]);
    expect(FORMAT.us).toMatchObject({ pages: 1, paper: 'Letter', langs: ['en'] });
    expect(FORMAT.de).toMatchObject({ signature: true, dates: 'numeric', langs: ['de', 'en'] });
  });
});

describe('relocate settings', () => {
  it('starts from defaults and keeps settings per resume', () => {
    const { result } = renderHook(() => [useRelocate('a'), useRelocate('b')] as const);
    expect(result.current[0]).toMatchObject({
      country: 'eu',
      lang: 'en',
      levels: { en: 'B2' },
      status: 'relocate',
      edits: {},
    });
    act(() => setRelocate('a', { country: 'de', lang: 'de' }));
    expect(result.current[0]).toMatchObject({ country: 'de', lang: 'de', status: 'relocate' });
    expect(result.current[1].country).toBe('eu');
  });

  it('adds and removes line edits', () => {
    const { result } = renderHook(() => useRelocate('c'));
    act(() => editLine('c', 'en', 'role', 'Data Analyst'));
    act(() => editLine('c', 'de', 'role', 'Datenanalyst'));
    expect(result.current.edits).toStrictEqual({
      'en:role': 'Data Analyst',
      'de:role': 'Datenanalyst',
    });
    act(() => editLine('c', 'en', 'role', undefined));
    expect(result.current.edits).toStrictEqual({ 'de:role': 'Datenanalyst' });
  });
});
