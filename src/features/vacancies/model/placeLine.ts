import type { TFunction } from 'i18next';
import type { Format } from '@/shared/lib/intl';
import type { Vacancy } from '@/shared/model/types';

export function placeLine(v: Vacancy, t: TFunction, f: Format) {
  const salary =
    v.salaryFrom && v.salaryTo
      ? t('common:salary.range', { from: f.rub(v.salaryFrom), to: f.rub(v.salaryTo) })
      : v.salaryFrom
        ? t('common:salary.from', { from: f.rub(v.salaryFrom) })
        : v.salaryTo
          ? t('common:salary.to', { to: f.rub(v.salaryTo) })
          : t('common:salary.none');
  return [v.city && `${v.city}, ${t(`common:format.${v.format}`)}`, salary]
    .filter(Boolean)
    .join(' · ');
}
