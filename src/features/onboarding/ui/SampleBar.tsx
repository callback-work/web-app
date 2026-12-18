import { Button } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { inSample, leaveSample } from '../model/store';

/** O-03: while the example is on, a plaque says the data is made up. */
export function SampleBar() {
  const { t } = useT('onboarding');
  if (!inSample) return null;
  return (
    <div role="status" className="cb-sample">
      <span data-text-style="label">{t('sample.plaque')}</span>
      <Button kind="ghost" onClick={() => leaveSample()}>{t('sample.own')}</Button>
    </div>
  );
}
