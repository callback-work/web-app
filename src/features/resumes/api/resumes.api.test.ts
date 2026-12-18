import { describe, it, expect, vi, beforeEach } from 'vitest';
import { db } from '@/shared/api/db';
import { ask } from '@/features/models/model/llm';
import { resumesApi } from './resumes.api';

vi.mock(import('@/features/models/model/llm'), () => ({ ask: vi.fn<typeof ask>() as typeof ask }));
const askMock = vi.mocked(ask);
const PARSED = {
  role: 'аналитик данных',
  city: 'Москва',
  summary: '',
  experience: [
    {
      company: 'Альфа',
      role: 'Стажёр',
      from: '2025-06',
      to: '',
      place: '',
      about: '',
      bullets: ['Собирал отчёты'],
    },
  ],
  projects: [],
  educations: [],
  skills: ['SQL'],
  extra: [],
  doubts: [],
};
const TEXT =
  'Иван Петров\nivan@mail.ru\nОпыт: Альфа, стажёр с июня 2025, собирал отчёты. Навыки: SQL';
const codeOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (error) {
    return (error as Error).message;
  }
  return 'ok';
};

beforeEach(() => {
  db.resumes.length = 0;
  askMock.mockReset();
  askMock.mockResolvedValue({ data: PARSED, model: 'm', ref: 'local:m', local: true });
});

describe('resumesApi.parse', () => {
  it('parses pasted text into the first, main resume', async () => {
    const steps: string[] = [];
    const r = await resumesApi.parse({
      kind: 'text',
      text: `  ${TEXT}  `,
      onProgress: (p) => steps.push(p.step),
    });
    expect(r).toMatchObject({
      title: 'Аналитик данных',
      fileName: 'Текст',
      main: true,
      name: 'Иван Петров',
      email: 'ivan@mail.ru',
      role: 'Аналитик данных',
      skills: ['SQL'],
    });
    expect(r.id).toMatch(/^r-/);
    expect(steps).toStrictEqual(['read', 'contacts']);
    expect(db.resumes).toHaveLength(1);
    expect(r).not.toBe(db.resumes[0]);
  });

  it('makes later resumes not main and names a story without a role', async () => {
    await resumesApi.parse({ kind: 'text', text: TEXT });
    askMock.mockResolvedValueOnce({
      data: { ...PARSED, role: '' },
      model: 'm',
      ref: 'local:m',
      local: true,
    });
    const r = await resumesApi.parse({
      kind: 'story',
      text: 'Учился в ВШЭ, делал проекты на Python',
    });
    expect(r).toMatchObject({ main: false, title: 'Новое резюме' });
    expect(askMock.mock.calls[1][0].system).toContain('своими словами');
  });

  it('reads a file and names the resume after it', async () => {
    const r = await resumesApi.parse({
      kind: 'file',
      file: new File([TEXT], 'Резюме Петров.txt', { type: 'text/plain' }),
    });
    expect(r).toMatchObject({ title: 'Резюме Петров', fileName: 'Резюме Петров.txt' });
  });

  it('turns read errors into ApiError invalid with the reason', async () => {
    await expect(
      codeOf(
        resumesApi.parse({ kind: 'file', file: new File(['x'], 'cv.png', { type: 'image/png' }) }),
      ),
    ).resolves.toBe('scan');
    await expect(
      codeOf(resumesApi.parse({ kind: 'file', file: new File(['x'], 'cv.odt') })),
    ).resolves.toBe('format');
    await expect(
      codeOf(resumesApi.parse({ kind: 'link', url: 'https://hh.ru/resume/1' })),
    ).resolves.toBe('notHh');
    expect(askMock).not.toHaveBeenCalled();
    expect(db.resumes).toHaveLength(0);
  });

  it('saves nothing when the model fails', async () => {
    askMock.mockRejectedValueOnce(new Error('down'));
    await expect(resumesApi.parse({ kind: 'text', text: TEXT })).rejects.toThrow('down');
    expect(db.resumes).toHaveLength(0);
  });
});

describe('resumesApi edits', () => {
  it('lists, gets, updates, copies, removes and restores', async () => {
    const r = await resumesApi.parse({ kind: 'text', text: TEXT });
    await expect(resumesApi.list()).resolves.toHaveLength(1);
    const got = await resumesApi.get(r.id);
    expect(got.title).toBe('Аналитик данных');
    const upd = await resumesApi.update(r.id, { title: 'Основное' });
    expect(upd.title).toBe('Основное');
    expect(Date.parse(upd.updatedAt)).toBeGreaterThanOrEqual(Date.parse(r.updatedAt));
    const copy = await resumesApi.copy(r.id);
    expect(copy).toMatchObject({ title: 'Основное (копия)', main: false });
    expect(copy.id).not.toBe(r.id);
    const gone = await resumesApi.remove(r.id);
    expect(gone.id).toBe(r.id);
    expect(db.resumes.map((x) => x.id)).toStrictEqual([copy.id]);
    await resumesApi.restore(gone);
    expect(db.resumes.map((x) => x.id)).toStrictEqual([copy.id, r.id]);
  });

  it('fails on an unknown id and leaves other resumes alone', async () => {
    const r = await resumesApi.parse({ kind: 'text', text: TEXT });
    await expect(codeOf(resumesApi.get('nope'))).resolves.toBe('not found');
    await expect(codeOf(resumesApi.update('nope', {}))).resolves.toBe('not found');
    await expect(codeOf(resumesApi.remove('nope'))).resolves.toBe('not found');
    expect(db.resumes.map((x) => x.id)).toStrictEqual([r.id]);
  });
});
