import type { Education, Resume } from '@/shared/model/types';

export const educationLine = (list: Education[]) =>
  list
    .filter((e) => e.place.trim())
    .map((e) => [e.place, e.field, e.year].filter(Boolean).join(', '))
    .join('; ');

export function educationsOf(r: Pick<Resume, 'education' | 'educations'>): Education[] {
  if (r.educations) {
    return r.educations;
  }
  return r.education
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split(',').map((s) => s.trim());
      const year = /^\d{4}$/.test(parts[parts.length - 1] ?? '') ? Number(parts.pop()) : undefined;
      const [place = '', ...rest] = parts;
      const field = rest.join(', ');
      return { place, field: field && field[0].toUpperCase() + field.slice(1), year };
    });
}
