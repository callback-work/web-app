import { Button, Modal, TextLink } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { giveConsent } from '../model/store';

export function ConsentDialog({
  open,
  onClose,
  onAccept,
  onSample,
}: {
  open: boolean;
  onClose: () => void;
  onAccept: () => void;
  onSample?: () => void;
}) {
  const { t } = useT('onboarding');
  const points = t('consent.points', { returnObjects: true }) as string[];
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('consent.title')}
      sub={t('consent.sub')}
      width={520}
      footer={
        <>
          <Button kind="ghost" size="md" onClick={onSample ?? onClose}>
            {onSample ? t('consent.sample') : t('common:notNow')}
          </Button>
          <Button
            size="md"
            onClick={() => {
              giveConsent();
              onAccept();
            }}
          >
            {t('consent.accept')}
          </Button>
        </>
      }
    >
      <ul data-text-style="body" className="prose-list" style={{ gap: 10 }}>
        {points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <TextLink data-text-style="label" href="#/help">
        {t('consent.full')}
      </TextLink>
    </Modal>
  );
}
