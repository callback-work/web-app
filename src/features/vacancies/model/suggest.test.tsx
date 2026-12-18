import { describe, it, expect } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/shared/api/db';
import { CITIES, ROLES } from '@/shared/model/dictionaries';
import type { Application, Vacancy } from '@/shared/model/types';
import { useSuggest } from './suggest';
import { partial } from '@/test/partial';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

describe('useSuggest', () => {
  it('collects unique companies, titles, skills and cities', async () => {
    db.vacancies.push(
      partial<Vacancy>({
        id: 'v1',
        company: 'Альфа',
        title: 'Аналитик BI',
        city: 'Тверь',
        format: 'office',
        source: 'hh',
        score: 1,
        matched: ['SQL'],
        gaps: [{ text: 'Tableau' }],
        requirements: [],
        duties: [],
        savedAt: '',
        postedAt: '',
      }),
      partial<Vacancy>({
        id: 'v2',
        company: ' Бета ',
        title: 'Тестировщик',
        city: '',
        format: 'office',
        source: 'hh',
        score: 1,
        matched: ['SQL'],
        gaps: [],
        requirements: [],
        duties: [],
        savedAt: '',
        postedAt: '',
      }),
    );
    db.applications.push(
      partial<Application>({
        id: 'a1',
        company: 'Альфа',
        title: 'Стажёр',
        city: '',
        source: 'hh',
        status: 'sent',
        archived: false,
        history: [],
      }),
    );
    db.resumes.push({
      id: 'r1',
      title: '',
      fileName: '',
      updatedAt: '',
      main: true,
      name: '',
      role: '',
      city: '',
      email: '',
      experience: [],
      skills: ['Python', 'SQL'],
      education: '',
      doubts: [],
    });
    const { result } = renderHook(() => useSuggest(), { wrapper });
    await waitFor(() => expect(result.current.companies).toStrictEqual(['Альфа', 'Бета']));
    expect(result.current.skills).toStrictEqual(['SQL', 'Tableau', 'Python']);
    expect(result.current.titles.slice(0, 3)).toStrictEqual([
      'Аналитик BI',
      'Тестировщик',
      'Стажёр',
    ]);
    expect(result.current.titlesAt(' Альфа ')[0]).toBe('Аналитик BI');
    expect(result.current.titlesAt('Бета')[0]).toBe('Аналитик BI');
    expect(result.current.roles).toStrictEqual([
      ...new Set([...ROLES, 'Аналитик BI', 'Тестировщик']),
    ]);
    expect(result.current.cities).toStrictEqual([...new Set([...CITIES, 'Тверь'])]);
  });
});
