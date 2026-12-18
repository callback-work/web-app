import { StatusLine } from '@/shared/ui';
import { useT } from '@/shared/i18n';

export function NoModelLine() {
  const { t } = useT('models');
  return (
    <StatusLine tone="info" icon="spark" action={{ label: t('connect'), to: '/settings/models' }}>
      {t('noneShort')}
    </StatusLine>
  );
}
