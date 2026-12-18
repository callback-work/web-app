import { StatusLine } from '@/shared/ui';
import { useT } from '@/shared/i18n';

/** Said wherever a task needs a model and none is connected, instead of a failed request. */
export function NoModelLine() {
  const { t } = useT('models');
  return <StatusLine tone="info" icon="spark" action={{ label: t('connect'), to: '/settings/models' }}>{t('noneShort')}</StatusLine>;
}
