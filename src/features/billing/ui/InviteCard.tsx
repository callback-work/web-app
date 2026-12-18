import { Button, Card, Field, toast } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { copyText } from '@/features/events/model/calendar';
import { inviteLink, useInvite } from '../model/invite';

export function InviteCard() {
  const { t } = useT('billing');
  const inv = useInvite();
  const link = inviteLink(inv.code);
  const copy = async (text: string) => {
    if (await copyText(text)) {
      toast(t('common:copied'), { icon: 'copy' });
    }
  };
  return (
    <Card title={t('invite.title')} gap={12}>
      <p data-text-style="body" className="muted">
        {t('invite.text')}
      </p>
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Field
            label={t('invite.link')}
            value={link}
            readOnly
            onFocus={(e) => e.currentTarget.select()}
          />
        </div>
        <Button size="md" kind="ghost" icon="copy" onClick={async () => copy(link)}>
          {t('invite.copy')}
        </Button>
      </div>
      <div className="row-wrap">
        <Button
          kind="transparent"
          icon="chat"
          onClick={async () => copy(t('invite.message', { link }))}
        >
          {t('invite.copyMessage')}
        </Button>
        <span data-text-style="body-sm" className="muted">
          {inv.joined ? t('invite.joined', { count: inv.joined }) : t('invite.none')}
        </span>
      </div>
    </Card>
  );
}
