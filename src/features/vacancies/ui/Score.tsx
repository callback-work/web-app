import { useT } from '@/shared/i18n';

/** Match score out of 100. «≈» marks the quick keyword score before the model's analysis. */
export function Score({ value, approx, size = 'sm' }: { value: number | null; approx?: boolean; size?: 'sm' | 'lg' }) {
  const { t } = useT('vacancies');
  if (value == null && size === 'lg') return <span data-text-style="body-sm" className="muted" style={{ whiteSpace: 'nowrap' }}>{t('noScore')}</span>;
  // In a row the score keeps its shape without a number, so the columns of a list stay lined up.
  if (value == null) {
    return (
      <span className="cb-score" aria-label={t('noScore')}>
        <span data-text-style="title-lg" className="muted" aria-hidden="true">—</span>
        <span data-text-style="caption" className="muted" aria-hidden="true">{t('noScore')}</span>
      </span>
    );
  }
  if (size === 'lg') {
    return (
      <div className="row" style={{ alignItems: 'baseline', gap: 10 }}>
        <span data-text-style="display" className="cb-score-big">{approx ? '≈' : ''}{value}</span>
        <span data-text-style="body" className="muted">{approx ? t('approx') : t('outOf')}</span>
      </div>
    );
  }
  return (
    <span className="cb-score" aria-label={`${approx ? '≈' : ''}${value} ${t('outOf')}`}>
      <span data-text-style="title-lg" aria-hidden="true">{approx ? '≈' : ''}{value}</span>
      <span data-text-style="caption" className="muted" aria-hidden="true">{t('outOf')}</span>
    </span>
  );
}
