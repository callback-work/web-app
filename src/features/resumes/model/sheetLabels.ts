import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import type { SheetLabels } from './sheet';

export function useSheetLabels(): SheetLabels {
  const { t } = useT('resumes');
  const f = useFormat();
  const fmt = new Intl.DateTimeFormat(f.locale, { month: 'short', year: 'numeric' });
  return {
    summary: t('sheet.summary'),
    skills: t('sheet.skills'),
    experience: t('sheet.experience'),
    projects: t('sheet.projects'),
    education: t('sheet.education'),
    additional: t('sheet.additional'),
    present: t('sheet.present'),
    month: (iso) => fmt.format(new Date(iso)).replace(/\s?г\.$/, ''),
  };
}
