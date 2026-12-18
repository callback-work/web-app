import { db, nowIso, persist, uid } from '@/shared/api/db';
import { ApiError, mutate, query } from '@/shared/api/client';
import type { Resume } from '@/shared/model/types';
import { readResumeFile, ReadError } from '../model/read';
import { parseResume } from '../model/parse';
import type { ParseProgress } from '../model/parse';

const find = (id: string) => {
  const r = db.resumes.find((x) => x.id === id);
  if (!r) {
    throw new ApiError('invalid', 'not found');
  }
  return r;
};

export type ParseInput = (
  | { kind: 'file'; file: File }
  | { kind: 'text'; text: string }
  | { kind: 'story'; text: string }
  | { kind: 'link'; url: string }
) & { onProgress?: (p: ParseProgress) => void };

export const resumesApi = {
  list: async () => query(() => db.resumes, { empty: () => [] }),
  get: async (id: string) => query(() => find(id)),

  parse: async (input: ParseInput) => {
    if (input.kind === 'link') {
      throw new ApiError('invalid', 'notHh');
    }
    let text: string;
    try {
      input.onProgress?.({ step: 'read', jobs: 0 });
      text = input.kind === 'file' ? await readResumeFile(input.file) : input.text.trim();
    } catch (error) {
      throw new ApiError('invalid', error instanceof ReadError ? error.code : 'broken');
    }
    const parsed = await parseResume(
      text,
      input.kind === 'story' ? 'story' : 'text',
      input.onProgress,
    );
    const r: Resume = {
      id: uid('r'),
      title:
        input.kind === 'file'
          ? input.file.name.replace(/\.[^.]+$/, '')
          : parsed.role || 'Новое резюме',
      fileName: input.kind === 'file' ? input.file.name : 'Текст',
      updatedAt: nowIso(),
      main: !db.resumes.some((x) => x.main),
      ...parsed,
    };
    db.resumes.push(r);
    persist();
    return structuredClone(r);
  },

  update: async (id: string, patch: Partial<Resume>) =>
    mutate(
      () => {
        const r = find(id);
        Object.assign(r, patch, { updatedAt: nowIso() });
        persist();
        return r;
      },
      { offlineOk: true },
    ),
  copy: async (id: string) =>
    mutate(
      () => {
        const r = structuredClone(find(id));
        r.id = uid('r');
        r.title = `${r.title} (копия)`;
        r.main = false;
        db.resumes.push(r);
        persist();
        return r;
      },
      { offlineOk: true },
    ),
  remove: async (id: string) =>
    mutate(
      () => {
        const [r] = db.resumes.splice(db.resumes.indexOf(find(id)), 1);
        persist();
        return r;
      },
      { offlineOk: true },
    ),
  restore: async (r: Resume) =>
    mutate(
      () => {
        db.resumes.push(r);
        persist();
        return r;
      },
      { offlineOk: true },
    ),
};
