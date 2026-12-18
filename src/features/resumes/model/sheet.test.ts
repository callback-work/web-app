import { describe, it, expect } from 'vitest';
import type { Resume } from '@/shared/model/types';
import { sheetOf, sheetText, toDocBlocks } from './sheet';
import type { SheetBlock, SheetLabels } from './sheet';
import { educationLine, educationsOf } from './education';

const L: SheetLabels = {
  summary: 'О себе',
  skills: 'Навыки',
  experience: 'Опыт работы',
  projects: 'Проекты',
  education: 'Образование',
  additional: 'Дополнительно',
  present: 'сейчас',
  month: (iso) => iso.slice(0, 7),
};

const R: Resume = {
  id: 'r1',
  title: 'Аналитик',
  fileName: 'cv.pdf',
  updatedAt: '2026-01-01',
  main: true,
  name: 'Иван Петров',
  role: 'Аналитик данных',
  city: 'Москва',
  email: 'ivan@mail.ru',
  phone: '+7 999 123-45-67',
  links: [{ label: 'GitHub', url: 'https://github.com/ivan' }],
  summary: 'Люблю данные',
  experience: [
    {
      company: 'Альфа Лаб',
      role: 'Стажёр',
      from: '2025-06-01',
      to: '2025-08-01',
      place: 'Москва',
      about: 'Финтех',
      bullets: ['Собирал отчёты', ' '],
    },
    { company: 'Бета', role: 'Аналитик', from: '2025-09-01', bullets: [] },
    { company: ' ', role: '', from: '', bullets: ['пусто'] },
  ],
  projects: [
    {
      title: 'Дашборд',
      role: 'Автор',
      period: '2024',
      place: 'Хакатон',
      text: 'Учебный проект',
      bullets: ['Power BI'],
    },
  ],
  skills: ['SQL', 'Python'],
  education: 'НИУ ВШЭ, прикладная математика, 2026',
  educations: [
    { place: 'НИУ ВШЭ', field: 'Прикладная математика', year: 2026 },
    { place: ' ', field: 'x' },
  ],
  extra: [{ label: 'Языки', text: 'Английский B2' }],
  doubts: [],
};

const markOf = (text: string): Pick<SheetBlock, 'mark' | 'id'> | undefined =>
  text === 'Собирал отчёты'
    ? { mark: 'edit', id: 'e1' }
    : text === 'SQL, Python'
      ? { mark: 'todo' }
      : undefined;

describe('sheetOf', () => {
  it('lays out a full resume', () => {
    expect(sheetOf(R, L)).toStrictEqual([
      { kind: 'name', text: 'Иван Петров' },
      { kind: 'headline', text: 'Аналитик данных' },
      { kind: 'contacts', text: 'Москва | +7 999 123-45-67 | ivan@mail.ru | GitHub' },
      { kind: 'lead', label: 'О себе', text: 'Люблю данные' },
      { kind: 'lead', label: 'Навыки', text: 'SQL | Python' },
      { kind: 'section', text: 'Опыт работы' },
      { kind: 'job', text: 'Стажёр', right: '2025-06 – 2025-08' },
      { kind: 'company', text: 'Альфа Лаб', right: 'Москва' },
      { kind: 'note', text: 'Финтех' },
      { kind: 'bullet', text: 'Собирал отчёты' },
      { kind: 'job', text: 'Аналитик', right: '2025-09 – сейчас' },
      { kind: 'company', text: 'Бета', right: undefined },
      { kind: 'section', text: 'Проекты' },
      { kind: 'job', text: 'Дашборд (Автор)', right: '2024' },
      { kind: 'company', text: '', right: 'Хакатон' },
      { kind: 'text', text: 'Учебный проект' },
      { kind: 'bullet', text: 'Power BI' },
      { kind: 'section', text: 'Образование' },
      { kind: 'job', text: 'НИУ ВШЭ', right: '2026' },
      { kind: 'company', text: 'Прикладная математика' },
      { kind: 'section', text: 'Дополнительно' },
      { kind: 'item', label: 'Языки', text: 'Английский B2' },
    ]);
  });

  it('leaves out empty sections and falls back to the education line', () => {
    const bare: Resume = {
      ...R,
      role: '',
      city: '',
      phone: undefined,
      email: '',
      links: undefined,
      summary: undefined,
      experience: [],
      projects: undefined,
      skills: [],
      educations: undefined,
      extra: [],
    };
    expect(sheetOf(bare, L)).toStrictEqual([
      { kind: 'name', text: 'Иван Петров' },
      { kind: 'section', text: 'Образование' },
      { kind: 'text', text: 'НИУ ВШЭ, прикладная математика, 2026' },
    ]);
  });

  it('marks blocks by their text, and skills by the comma list', () => {
    const marked = sheetOf(R, L, markOf);
    expect(marked.find((b) => b.text === 'Собирал отчёты')).toMatchObject({
      mark: 'edit',
      id: 'e1',
    });
    expect(marked.find((b) => b.label === 'Навыки')).toMatchObject({ mark: 'todo' });
    expect(marked.find((b) => b.text === 'Power BI')?.mark).toBeUndefined();
  });
});

describe('toDocBlocks and sheetText', () => {
  const blocks = sheetOf({ ...R, projects: undefined, extra: [{ label: 'Языки', text: 'B2' }] }, L);

  it('maps sheet blocks to docx blocks', () => {
    const doc = toDocBlocks(blocks);
    expect(doc.slice(0, 7)).toStrictEqual([
      { kind: 'title', text: 'Иван Петров' },
      { kind: 'text', text: 'Аналитик данных' },
      { kind: 'muted', text: 'Москва | +7 999 123-45-67 | ivan@mail.ru | GitHub' },
      { kind: 'text', text: 'О СЕБЕ: Люблю данные' },
      { kind: 'text', text: 'НАВЫКИ: SQL | Python' },
      { kind: 'heading', text: 'ОПЫТ РАБОТЫ' },
      { kind: 'text', text: 'Стажёр | 2025-06 – 2025-08' },
    ]);
    expect(doc).toContainEqual({ kind: 'muted', text: 'Альфа Лаб | Москва' });
    expect(doc).toContainEqual({ kind: 'muted', text: 'Финтех' });
    expect(doc).toContainEqual({ kind: 'bullet', text: 'Собирал отчёты' });
    expect(doc.at(-1)).toStrictEqual({ kind: 'bullet', text: 'Языки: B2' });
  });

  it('renders plain text for copying', () => {
    const text = sheetText(blocks);
    expect(text.startsWith('Иван Петров\nАналитик данных\n')).toBe(true);
    expect(text).toContain(
      'НАВЫКИ: SQL | Python\n\nОПЫТ РАБОТЫ\nСтажёр | 2025-06 – 2025-08\nАльфа Лаб | Москва\nФинтех\n• Собирал отчёты',
    );
    expect(text.endsWith('\n\nДОПОЛНИТЕЛЬНО\n• Языки: B2')).toBe(true);
  });
});

describe('education', () => {
  it('joins education entries into one line', () => {
    expect(
      educationLine([
        { place: 'ВШЭ', field: 'Экономика', year: 2024 },
        { place: ' ', field: 'x' },
        { place: 'Курсы', field: '' },
      ]),
    ).toBe('ВШЭ, Экономика, 2024; Курсы');
  });

  it('splits an old education line back into entries', () => {
    expect(
      educationsOf({
        education: 'НИУ ВШЭ, прикладная математика, 2026; Курсы Яндекса',
        educations: undefined,
      }),
    ).toStrictEqual([
      { place: 'НИУ ВШЭ', field: 'Прикладная математика', year: 2026 },
      { place: 'Курсы Яндекса', field: '', year: undefined },
    ]);
    expect(educationsOf({ education: '', educations: undefined })).toStrictEqual([]);
  });

  it('prefers structured entries', () => {
    const list = [{ place: 'МГУ', field: 'Физика' }];
    expect(educationsOf({ education: 'другое', educations: list })).toBe(list);
  });
});
