import type { ReactNode } from 'react';
import { Button, Card, Empty } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useIsPro, type ProFeature } from '../model/plan';

/** B-01: a Pro feature on the free plan. It says what the feature does and leads to the plans: nothing is hidden or greyed out. */
export function ProCard({ feature, title }: { feature: ProFeature; title?: string }) {
  const { t } = useT('billing');
  return (
    <Card title={title}>
      <Empty icon="star" title={t('gate.title')} text={t(`gate.${feature}`)} actions={<Button size="md" to="/plans">{t('gate.plans')}</Button>} />
    </Card>
  );
}

/** The children on Pro, the lock card on the free plan. */
export function ProGate({ feature, title, children }: { feature: ProFeature; title?: string; children: ReactNode }) {
  return useIsPro() ? <>{children}</> : <ProCard feature={feature} title={title} />;
}
