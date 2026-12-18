import { Button, Card, toast } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { downloadBlob } from '@/shared/lib/docx';
import { inviteLink, useInvite } from '@/features/billing/model/invite';
import { copyText } from '../model/calendar';

export interface ShareNumbers {
  weeks: number;
  apps: number;
  interviews: number;
  offers: number;
}

export function ShareCard({ n }: { n: ShareNumbers }) {
  const { t } = useT('events');
  const { code } = useInvite();
  const link = inviteLink(code);
  const title = t('finish.share.headline', {
    weeks: t('today:weekPage.weeks', { count: n.weeks }),
  });
  const line = [
    t('finish.share.apps', { count: n.apps }),
    t('finish.share.interviews', { count: n.interviews }),
    t('finish.share.offers', { count: n.offers }),
  ].join(' · ');
  const text = `${title}. ${line}. ${t('finish.share.with', { link })}`;
  const shareText = async () => {
    try {
      await navigator.share({ text });
    } catch {}
  };

  const onImage = () => {
    const c = document.createElement('canvas');
    c.width = 1200;
    c.height = 630;
    const g = c.getContext('2d');
    if (!g) {
      return;
    }
    const font = getComputedStyle(document.body).fontFamily;
    g.fillStyle = '#F4F6FA';
    g.fillRect(0, 0, 1200, 630);
    g.fillStyle = '#FFFFFF';
    g.beginPath();
    g.roundRect(60, 60, 1080, 510, 40);
    g.fill();
    g.fillStyle = '#0F1115';
    g.font = `600 28px ${font}`;
    g.fillText('Callback', 120, 140);
    g.font = `600 72px ${font}`;
    g.fillText(title, 120, 300, 960);
    g.fillStyle = '#5B6270';
    g.font = `400 36px ${font}`;
    g.fillText(line, 120, 380, 960);
    g.fillStyle = '#12B76A';
    g.beginPath();
    g.arc(1060, 140, 18, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#5B6270';
    g.font = `400 26px ${font}`;
    g.fillText(t('finish.share.footer'), 120, 510, 960);
    c.toBlob((b) => {
      if (b) {
        downloadBlob(b, 'callback.png');
        toast(t('finish.share.saved'), { icon: 'download' });
      }
    }, 'image/png');
  };

  return (
    <Card title={t('finish.share.title')} gap={12}>
      <div className="cb-share" aria-label={t('finish.share.preview')}>
        <span data-text-style="label">Callback</span>
        <span data-text-style="heading-sm">{title}</span>
        <span data-text-style="body" className="muted">
          {line}
        </span>
      </div>
      <p data-text-style="body-sm" className="muted">
        {t('finish.share.note')}
      </p>
      <div className="row-wrap">
        <Button kind="ghost" icon="download" onClick={onImage}>
          {t('finish.share.image')}
        </Button>
        <Button
          kind="ghost"
          icon="copy"
          onClick={async () => {
            if (await copyText(text)) {
              toast(t('common:copied'), { icon: 'copy' });
            }
          }}
        >
          {t('finish.share.copy')}
        </Button>
        {'share' in navigator && (
          <Button
            kind="transparent"
            icon="link"
            onClick={() => {
              void shareText();
            }}
          >
            {t('finish.share.native')}
          </Button>
        )}
      </div>
    </Card>
  );
}
