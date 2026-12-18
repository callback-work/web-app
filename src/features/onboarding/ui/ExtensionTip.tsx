import { Button, Card, CloseButton, TileIcon } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useDemo } from '@/shared/lib/demo';
import { dismissExtTip, extensionSupported, useOnboarding } from '../model/store';

/** O-04: a tip, not a modal. Shown once, until dismissed. */
export function ExtensionTip() {
  const { t } = useT('onboarding');
  const installed = useDemo((s) => s.extension);
  const state = useOnboarding((s) => s.extTip);
  if (installed || state === 'dismissed') return null;
  const ok = extensionSupported();
  return (
    <Card tint="white" gap={10}>
      <div className="row"><TileIcon name="puzzle" filled /><span data-text-style="label-lg" style={{ flex: 1 }}>{ok ? t('ext.title') : t('ext.noTitle')}</span><CloseButton onClick={dismissExtTip} /></div>
      <p data-text-style="body-sm" className="muted">{ok ? t('ext.text') : t('ext.noText')}</p>
      <div className="row-wrap">
        {ok ? <><Button to="/extension">{t('ext.add')}</Button><Button kind="transparent" onClick={dismissExtTip}>{t('ext.later')}</Button></>
          : <Button kind="ghost" onClick={dismissExtTip}>{t('ext.ok')}</Button>}
      </div>
    </Card>
  );
}
