import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button, Hint, Icon, Modal, Segmented, SelectField, SwitchRow } from '@/shared/ui';
import { setDemo, useDemo } from '@/shared/lib/demo';
import type { Plan, ScreenState } from '@/shared/lib/demo';
import { clearStored } from '@/shared/lib/storage';
import { setMailStatus, useMail } from '@/features/mail/model/store';
import type { MailStatus } from '@/features/mail/model/store';
import { inSample, leaveSample, startSample } from '@/features/onboarding/model/store';
import { setLocale } from '@/shared/i18n';
import type { Locale } from '@/shared/i18n';

export function DemoPanel({ variant = 'fab' }: { variant?: 'fab' | 'icon' }) {
  const { t, i18n } = useTranslation('common');
  const [open, setOpen] = useState(false);
  const demo = useDemo();
  const qc = useQueryClient();
  const mail = useMail((s) => s.status);
  const apply = (patch: Parameters<typeof setDemo>[0]) => {
    setDemo(patch);
    void qc.resetQueries();
  };
  return (
    <>
      <Hint label={t('demo.open')} placement="top">
        <Button
          kind={variant === 'icon' ? 'transparent' : 'ghost'}
          size={variant === 'icon' ? 'md' : 'sm'}
          square={variant === 'icon'}
          className={variant === 'icon' ? 'cb-demo-icon' : 'cb-demo-fab'}
          onClick={() => setOpen(true)}
          aria-label={t('demo.open')}
        >
          <Icon name="flask" size={variant === 'icon' ? undefined : 'xs'} />
          {variant === 'fab' && t('demo.title')}
          {demo.screen !== 'normal' && <span className="cb-demo-dot" aria-hidden="true" />}
        </Button>
      </Hint>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t('demo.title')}
        sub={t('demo.hint')}
        width={520}
        footer={
          <>
            <Button
              kind="transparent"
              size="md"
              onClick={() => {
                if (inSample) {
                  leaveSample('#/welcome');
                } else {
                  void clearStored().then(() => {
                    window.location.hash = '#/welcome';
                    window.location.reload();
                  });
                }
              }}
            >
              {inSample ? t('demo.own') : t('demo.firstRun')}
            </Button>
            {!inSample && (
              <Button kind="ghost" size="md" onClick={() => startSample()}>
                {t('demo.reset')}
              </Button>
            )}
            <Button size="md" to="/screens" onClick={() => setOpen(false)}>
              {t('demo.screens')}
            </Button>
          </>
        }
      >
        <div className="stack-8">
          <span data-text-style="label">{t('demo.screen')}</span>
          <Segmented<ScreenState>
            stretch
            label={t('demo.screen')}
            value={demo.screen}
            onChange={(v) => apply({ screen: v })}
            items={(['normal', 'empty', 'loading', 'error', 'offline'] as const).map((v) => ({
              value: v,
              label: t(`demo.${v}`),
            }))}
          />
        </div>
        <div className="split split-even">
          <SelectField<MailStatus>
            label={t('demo.mail')}
            value={mail}
            onChange={(v) => {
              setMailStatus(v);
              void qc.resetQueries();
            }}
            options={(['connected', 'none', 'expired'] as const).map((v) => ({
              value: v,
              label: t(`demo.${v}`),
            }))}
          />
          <SelectField<Plan>
            label={t('demo.plan')}
            value={demo.plan}
            onChange={(v) => apply({ plan: v })}
            options={(['free', 'pro'] as const).map((v) => ({ value: v, label: t(`demo.${v}`) }))}
          />
        </div>
        <SelectField<Locale>
          label="Язык · Language"
          value={(i18n.language as Locale) ?? 'ru'}
          onChange={setLocale}
          options={[
            { value: 'ru', label: 'Русский' },
            { value: 'en', label: 'English' },
          ]}
        />
        <SwitchRow
          label={t('demo.extension')}
          checked={demo.extension}
          onChange={(v) => apply({ extension: v })}
        />
        <SwitchRow
          label={t('demo.newVersion')}
          checked={demo.newVersion}
          onChange={(v) => apply({ newVersion: v })}
        />
        <p data-text-style="body-sm" className="muted">
          {t('demo.keys')}
        </p>
      </Modal>
    </>
  );
}
