import type { ReactNode } from 'react';
import { Button, Card, Empty } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useIsPro } from '../model/plan';
import type { ProFeature } from '../model/plan';

export function ProCard({ feature, title }: { feature: ProFeature; title?: string }) {
  const { t } = useT('billing');
  return (
    <Card title={title}>
      <Empty
        icon="star"
        title={t('gate.title')}
        text={t(`gate.${feature}`)}
        actions={
          <Button size="md" to="/plans">
            {t('gate.plans')}
          </Button>
        }
      />
    </Card>
  );
}

export function ProGate({
  feature,
  title,
  children,
}: {
  feature: ProFeature;
  title?: string;
  children: ReactNode;
}) {
  return useIsPro() ? <>{children}</> : <ProCard feature={feature} title={title} />;
}
