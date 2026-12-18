import { Button, Card, CloseButton, TileIcon } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useExtension } from '@/features/extension/model/presence';
import { dismissExtTip, extensionSupported, useOnboarding } from '../model/store';

export function ExtensionTip() {
  const { t } = useT('onboarding');
  const { installed } = useExtension();
  const state = useOnboarding((s) => s.extTip);
  if (installed || state === 'dismissed') {
    return null;
  }
  const ok = extensionSupported();
  return (
    <Card tint="white" gap={10}>
      <div className="row">
        <TileIcon name="puzzle" filled />
        <span data-text-style="label-lg" style={{ flex: 1 }}>
          {ok ? t('ext.title') : t('ext.noTitle')}
        </span>
        <CloseButton onClick={() => dismissExtTip()} />
      </div>
      <p data-text-style="body-sm" className="muted">
        {ok ? t('ext.text') : t('ext.noText')}
      </p>
      <div className="row-wrap">
        {ok ? (
          <>
            <Button to="/extension">{t('ext.add')}</Button>
            <Button kind="transparent" onClick={() => dismissExtTip()}>
              {t('ext.later')}
            </Button>
          </>
        ) : (
          <Button kind="ghost" onClick={() => dismissExtTip()}>
            {t('ext.ok')}
          </Button>
        )}
      </div>
    </Card>
  );
}
