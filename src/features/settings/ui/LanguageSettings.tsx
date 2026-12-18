import { Card, FORM_GAP, InfoRow, SelectField } from '@/shared/ui';
import { setLocale, useT } from '@/shared/i18n';
import type { Locale } from '@/shared/i18n';
import { useFormat, addDays } from '@/shared/lib/intl';

export function LanguageSettings() {
  const { t, i18n } = useT('settings');
  const f = useFormat();
  const now = new Date();
  return (
    <>
      <Card title={t('language.title')} gap={FORM_GAP}>
        <SelectField<Locale>
          label={t('language.label')}
          value={i18n.language as Locale}
          onChange={(l) => setLocale(l)}
          options={[
            { value: 'ru', label: t('language.ru') },
            { value: 'en', label: t('language.en') },
          ]}
        />
      </Card>
      <Card title={t('language.preview')} gap={4}>
        <div>
          <InfoRow icon="calendar" title={t('language.date')} text={f.cap(f.dayLong(now))} />
          <InfoRow icon="clock" title={t('language.time')} text={f.dayTime(addDays(5))} />
          <InfoRow icon="card" title={t('language.money')} text={f.rub(90_000)} />
          <InfoRow
            icon="chart"
            title={t('language.number')}
            text={`${f.number(1_234_567)} · ${f.percent(0.45)}`}
          />
          <InfoRow
            icon="refresh"
            title={t('language.relative')}
            text={f.list([f.relDays(addDays(-1)), f.relDays(addDays(3))])}
            last
          />
        </div>
      </Card>
    </>
  );
}
