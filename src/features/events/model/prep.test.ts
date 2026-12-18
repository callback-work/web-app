import { describe, it, expect } from 'vitest';
import type { Resume, Vacancy } from '@/shared/model/types';
import type { Debrief } from './debrief';
import { CALL_TOPICS, interviewQuestions } from './prep';
import { partial } from '@/test/partial';

const vacancy = partial<Vacancy>({ matched: ['SQL', 'Python', 'A/B-тесты', 'Excel'] });
const resume = partial<Resume>({
  experience: [
    {
      company: 'X',
      role: 'Analyst',
      from: '2024',
      bullets: [
        'Увеличил конверсию на 15%',
        'Ходил на встречи',
        'Запустил новый отчёт',
        'Сократил время на 2 раза',
        'Внедрил A/B',
      ],
    },
  ],
});
const debrief = (p: Partial<Debrief>): Debrief => ({
  appId: 'other',
  company: 'Beta',
  at: '',
  how: 'bad',
  asked: '',
  stuck: '',
  next: '',
  ...p,
});

describe('interviewQuestions', () => {
  it('collects requirement, resume and past questions in order', () => {
    const qs = interviewQuestions(
      vacancy,
      resume,
      [
        debrief({ stuck: 'Оконные функции\nКейсы\nТретье' }),
        debrief({ appId: 'me', stuck: 'Своё' }),
      ],
      { appId: 'me', limit: 20 },
    );
    expect(qs.filter((q) => q.why === 'req').map((q) => q.text)).toStrictEqual([
      'SQL',
      'Python',
      'A/B-тесты',
    ]);
    expect(qs.filter((q) => q.why === 'resume').map((q) => q.text)).toStrictEqual([
      'Увеличил конверсию на 15%',
      'Запустил новый отчёт',
      'Сократил время на 2 раза',
    ]);
    expect(qs.filter((q) => q.why === 'past')).toStrictEqual([
      { text: 'Оконные функции', why: 'past', source: 'Beta' },
      { text: 'Кейсы', why: 'past', source: 'Beta' },
    ]);
    expect(qs.map((q) => q.why)).toStrictEqual([
      'req',
      'req',
      'req',
      'resume',
      'resume',
      'resume',
      'past',
      'past',
    ]);
  });

  it('respects the limit and works without data', () => {
    expect(interviewQuestions(vacancy, resume, [], { appId: 'me' })).toHaveLength(6);
    expect(interviewQuestions(vacancy, resume, [], { appId: 'me', limit: 2 })).toHaveLength(2);
    expect(interviewQuestions(undefined, undefined, [], { appId: 'me' })).toStrictEqual([]);
  });

  it('lists call topics', () => {
    expect(CALL_TOPICS).toStrictEqual(['salary', 'format', 'start', 'why']);
  });
});
