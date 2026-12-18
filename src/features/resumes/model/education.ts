import type { Education, Resume } from '@/shared/model/types';

/** «НИУ ВШЭ, прикладная математика, 2026»: the one line exports and the model read. */
export const educationLine = (list: Education[]) =>
  list.filter((e) => e.place.trim()).map((e) => [e.place, e.field, e.year].filter(Boolean).join(', ')).join('; ');

/**
 * The structured list. Resumes parsed before it existed have only the line: split it back the way the parser wrote it,
 * place first, the year last if it looks like one, everything between is the field.
 */
export function educationsOf(r: Pick<Resume, 'education' | 'educations'>): Education[] {
  if (r.educations) return r.educations;
  return r.education.split(';').map((s) => s.trim()).filter(Boolean).map((line) => {
    const parts = line.split(',').map((s) => s.trim());
    const year = /^\d{4}$/.test(parts[parts.length - 1] ?? '') ? Number(parts.pop()) : undefined;
    const [place = '', ...rest] = parts;
    const field = rest.join(', ');
    return { place, field: field && field[0].toUpperCase() + field.slice(1), year };
  });
}
