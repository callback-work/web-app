import { useState } from 'react';
import { Button, Card, InfoRow, Modal, NavList, NavRow, StatusLine } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat, addDays } from '@/shared/lib/intl';
import { setDemo, useDemo } from '@/shared/lib/demo';

export function AboutSettings() {
  const { t } = useT('help');
  const f = useFormat();
  const demo = useDemo();
  const [doc, setDoc] = useState<'offer' | 'policy' | 'licenses'>();
  return (
    <>
      {!demo.extension && (
        <StatusLine tone="warning" action={{ label: t('about.extUpdate'), to: '/extension' }}>
          {t('about.extOld')}
        </StatusLine>
      )}
      <Card title={t('about.title')} gap={8}>
        <div>
          <InfoRow
            icon="info"
            title={t('about.version', { v: '0.7.0' })}
            text={t('about.versionText', { date: f.day(addDays(-2)) })}
            last={!demo.newVersion}
          />
          {demo.newVersion && (
            <InfoRow
              icon="refresh"
              title={t('about.update', { v: '0.8.0' })}
              text={t('about.updateText')}
              right={
                <Button
                  onClick={() => {
                    setDemo({ newVersion: false });
                    window.location.reload();
                  }}
                >
                  {t('about.reload')}
                </Button>
              }
            />
          )}
          <InfoRow
            icon="doc"
            title={t('about.news')}
            text={t('about.newsText')}
            right={<Button kind="ghost">{t('about.read')}</Button>}
            last
          />
        </div>
      </Card>
      <Card title={t('about.docs')} gap={8}>
        <NavList>
          <NavRow icon="doc" title={t('about.offer')} onClick={() => setDoc('offer')} />
          <NavRow icon="shield" title={t('about.policy')} onClick={() => setDoc('policy')} />
          <NavRow
            icon="list"
            title={t('about.licenses')}
            sub={t('about.licensesText')}
            onClick={() => setDoc('licenses')}
          />
          <NavRow
            icon="flask"
            title={t('about.screens')}
            sub={t('about.screensText')}
            to="/screens"
            last
          />
        </NavList>
      </Card>
      <Modal
        open={Boolean(doc)}
        onClose={() => setDoc(undefined)}
        title={doc ? t(`about.${doc}`) : ''}
        width={520}
        footer={
          <Button size="md" onClick={() => setDoc(undefined)}>
            {t('common:close')}
          </Button>
        }
      >
        <p data-text-style="body">{doc ? t(`about.docText.${doc}`) : ''}</p>
      </Modal>
    </>
  );
}
