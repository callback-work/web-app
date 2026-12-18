import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from '@tanstack/react-router';
import {
  BareFrame,
  Bar,
  Button,
  ErrorLine,
  Field,
  Icon,
  StatusLine,
  TileIcon,
  toast,
} from '@/shared/ui';
import type { IconName } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { copyText } from '@/features/events/model/calendar';
import { useConsentGate } from '@/features/onboarding/ui/useConsentGate';
import { inSample } from '@/features/onboarding/model/store';
import { presenceStore, useExtension } from '@/features/extension/model/presence';
import { helper, mailErrorCode, mailErrorDetail, useHelper } from '../model/helper';
import type { MailErrorCode } from '../model/helper';
import { connected, providerOf, useMail } from '../model/store';
import type { Provider } from '../model/store';
import { useDownload } from '../model/download';

type Step = 'intro' | 'extension' | 'helper' | 'address' | 'password' | 'done';
const COUNTED: Step[] = ['extension', 'helper', 'address', 'password'];
const ICON: Record<Step, IconName> = {
  intro: 'mail',
  extension: 'puzzle',
  helper: 'download',
  address: 'at',
  password: 'key',
  done: 'checkCircle',
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const LINKS: Partial<Record<Provider, Array<string | undefined>>> = {
  gmail: [
    'https://myaccount.google.com/signinoptions/twosv',
    'https://myaccount.google.com/apppasswords',
  ],
  yandex: ['https://mail.yandex.ru/#setup/client', 'https://id.yandex.ru/security/app-passwords'],
  mailru: ['https://account.mail.ru/user/2-step-auth/passwords/'],
  icloud: ['https://account.apple.com/account/manage'],
  rambler: ['https://mail.rambler.ru/settings/mailapps'],
  yahoo: ['https://login.yahoo.com/account/security/app-passwords'],
};

interface NumStep {
  t: string;
  s?: string;
  link?: string;
}

function Steps({ items, extra }: { items: NumStep[]; extra?: (i: number) => ReactNode }) {
  return (
    <ol className="clean-list">
      {items.map((s, i) => (
        <li key={s.t} className="cb-num-step" data-last={i === items.length - 1 || undefined}>
          <span data-text-style="label" className="cb-task-n" style={{ background: 'var(--bg)' }}>
            {i + 1}
          </span>
          <span className="stack-8">
            <span>
              <span data-text-style="label-lg" style={{ display: 'block' }}>
                {s.t}
              </span>
              {s.s && (
                <span data-text-style="body-sm" className="muted">
                  {s.s}
                </span>
              )}
            </span>
            {extra?.(i)}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Frame({
  step,
  title,
  text,
  children,
  onBack,
  next,
}: {
  step: Step;
  title: string;
  text?: string;
  children?: ReactNode;
  onBack?: () => void;
  next?: ReactNode;
}) {
  const { t } = useT('mailSetup');
  const n = COUNTED.indexOf(step);
  return (
    <BareFrame width={600}>
      {n !== -1 && (
        <div className="stack-8">
          <span data-text-style="body-sm" className="muted">
            {t('step', { n: n + 1, total: COUNTED.length })}
          </span>
          <Bar
            value={((n + 1) / COUNTED.length) * 100}
            label={t('step', { n: n + 1, total: COUNTED.length })}
          />
        </div>
      )}
      <TileIcon name={ICON[step]} size="lg" filled />
      <div className="stack-8">
        <h1 data-text-style="heading-lg" data-page-title tabIndex={-1}>
          {title}
        </h1>
        {text && (
          <p data-text-style="body" className="muted">
            {text}
          </p>
        )}
      </div>
      {children}
      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        {onBack ? (
          <Button size="md" kind="transparent" icon="back" onClick={onBack}>
            {t('back')}
          </Button>
        ) : (
          <span />
        )}
        {next}
      </div>
    </BareFrame>
  );
}

export function ConnectPage() {
  const h = useHelper();
  const ext = useExtension();
  const extReady = ext.has('mail') && presenceStore.get().features.includes('mail');
  const [step, setStep] = useState<Step>('intro');
  const [address, setAddress] = useState(useMail((s) => s.address));
  const firstOpen = (): Step =>
    extReady ? (h.state === 'ready' ? 'address' : 'helper') : 'extension';
  const go = (s: Step) => {
    setStep(s);
    window.scrollTo({ top: 0 });
  };
  if (step === 'intro') {
    return <Intro onStart={() => go(firstOpen())} />;
  }
  if (step === 'extension') {
    return (
      <ExtensionStep
        ready={extReady}
        installed={ext.installed}
        version={ext.version}
        onBack={() => go('intro')}
        onNext={() => go(h.state === 'ready' ? 'address' : 'helper')}
      />
    );
  }
  if (step === 'helper') {
    return (
      <HelperStep
        state={h.state}
        version={h.version}
        onBack={() => go('extension')}
        onNext={() => go('address')}
      />
    );
  }
  if (step === 'address') {
    return (
      <AddressStep
        address={address}
        setAddress={setAddress}
        onBack={() => go('helper')}
        onNext={() => go('password')}
      />
    );
  }
  if (step === 'password') {
    return (
      <PasswordStep address={address.trim()} onBack={() => go('address')} done={() => go('done')} />
    );
  }
  return <DoneStep />;
}

function Intro({ onStart }: { onStart: () => void }) {
  const { t } = useT('mailSetup');
  const { t: tm } = useT('mail');
  const mail = useMail((s) => s);
  const { gate, dialog } = useConsentGate();
  const points = t('intro.points', { returnObjects: true }) as string[];
  const need = t('intro.needList', { returnObjects: true }) as string[];
  const icons = ['shield', 'eye', 'key', 'lock'] as const;
  return (
    <Frame
      step="intro"
      title={t('intro.title')}
      text={t('intro.text')}
      next={
        inSample ? (
          <Button size="md" kind="ghost" to="/today">
            {t('later')}
          </Button>
        ) : (
          <Button size="md" onClick={() => gate(onStart)}>
            {t('intro.start')}
          </Button>
        )
      }
    >
      <ul className="clean-list stack">
        {points.map((p, i) => (
          <li key={p} className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
            <Icon name={icons[i] ?? 'check'} size="md" style={{ marginTop: 3 }} />
            <span data-text-style="body">{p}</span>
          </li>
        ))}
      </ul>
      <p data-text-style="body-sm" className="muted">
        {tm('connect.modelNote')}
      </p>
      {inSample ? (
        <StatusLine tone="info" icon="info">
          {t('intro.sample')}
        </StatusLine>
      ) : (
        <>
          {mail.status !== 'none' &&
            (mail.history === 'done' ? (
              <StatusLine
                tone="info"
                icon="mail"
                action={{ label: t('intro.settings'), to: '/settings/mail' }}
              >
                {t('intro.connected', { address: mail.address })}
              </StatusLine>
            ) : (
              <StatusLine
                tone="info"
                icon="mail"
                action={{ label: t('intro.collect'), to: '/mail/collect' }}
              >
                {t('intro.notCollected', { address: mail.address })}
              </StatusLine>
            ))}
          <div className="stack-8">
            <span data-text-style="label-lg">{t('intro.need')}</span>
            <Steps items={need.map((x) => ({ t: x }))} />
          </div>
        </>
      )}
      {dialog}
    </Frame>
  );
}

function ExtensionStep({
  ready,
  installed,
  version,
  onBack,
  onNext,
}: {
  ready: boolean;
  installed: boolean;
  version?: string;
  onBack: () => void;
  onNext: () => void;
}) {
  const { t } = useT('mailSetup');
  const { t: te } = useT('extension');
  const steps = te('install.steps', { returnObjects: true }) as NumStep[];
  return (
    <Frame
      step="extension"
      title={t('extension.title')}
      text={t('extension.text')}
      onBack={onBack}
      next={
        <Button size="md" disabled={!ready} onClick={onNext}>
          {t('next')}
        </Button>
      }
    >
      {ready ? (
        <StatusLine tone="success" icon="check">
          {t('extension.done', { version: version ?? '' })}
        </StatusLine>
      ) : (
        <>
          {installed ? (
            <StatusLine tone="warning" icon="alert">
              {t('extension.update')}
            </StatusLine>
          ) : (
            <Steps items={steps} />
          )}
          <StatusLine tone="neutral" busy>
            {t('extension.waiting')}
          </StatusLine>
        </>
      )}
    </Frame>
  );
}

function HelperStep({
  state,
  version,
  onBack,
  onNext,
}: {
  state: ReturnType<typeof useHelper>['state'];
  version?: string;
  onBack: () => void;
  onNext: () => void;
}) {
  const { t } = useT('mailSetup');
  const d = useDownload();
  const ready = state === 'ready';
  const items = d
    ? (t(`helper.${d.os === 'darwin' ? 'mac' : d.os}`, { returnObjects: true }) as NumStep[])
    : [];
  const copy = async () => {
    if (d?.command && (await copyText(d.command))) {
      toast(t('common:copied'), { icon: 'copy' });
    }
  };
  const extra = (i: number) => {
    if (!d) {
      return null;
    }
    if (d.command && i === 1) {
      return (
        <>
          <Field
            label={t('helper.command')}
            value={d.command}
            readOnly
            spellCheck={false}
            onFocus={(e) => e.currentTarget.select()}
          />
          <div className="row">
            <Button
              icon="copy"
              onClick={() => {
                void copy();
              }}
            >
              {t('helper.copy')}
            </Button>
          </div>
        </>
      );
    }
    if (!d.command && i === 0) {
      return (
        <div className="row">
          <Button icon="download" href={d.url}>
            {t('helper.download')}
          </Button>
        </div>
      );
    }
    return null;
  };
  return (
    <Frame
      step="helper"
      title={t('helper.title')}
      text={t('helper.text')}
      onBack={onBack}
      next={
        <Button size="md" disabled={!ready} onClick={onNext}>
          {t('next')}
        </Button>
      }
    >
      {ready ? (
        <StatusLine tone="success" icon="check">
          {t('helper.done', { version: version ?? '' })}
        </StatusLine>
      ) : (
        <>
          {state === 'broken' && (
            <StatusLine tone="warning" icon="alert">
              {t('helper.broken')}
            </StatusLine>
          )}
          <Steps items={items} extra={extra} />
          <StatusLine tone="neutral" busy>
            {t('helper.waiting')}
          </StatusLine>
        </>
      )}
    </Frame>
  );
}

function AddressStep({
  address,
  setAddress,
  onBack,
  onNext,
}: {
  address: string;
  setAddress: (v: string) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const { t } = useT('mailSetup');
  const { t: tm } = useT('mail');
  const clean = address.trim();
  const valid = EMAIL.test(clean);
  const provider = providerOf(clean);
  const ok = valid && provider !== 'outlook';
  return (
    <Frame
      step="address"
      title={t('address.title')}
      text={t('address.text')}
      onBack={onBack}
      next={
        <Button size="md" disabled={!ok} type="submit" form="mail-address">
          {t('next')}
        </Button>
      }
    >
      <form
        id="mail-address"
        className="stack-12"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) {
            onNext();
          }
        }}
      >
        <Field
          label={t('address.label')}
          type="email"
          autoComplete="email"
          inputMode="email"
          autoFocus
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          error={address && !valid ? tm('connect.invalid') : undefined}
        />
        {valid && provider === 'outlook' && (
          <StatusLine tone="warning" icon="alert">
            {tm('connect.provider.outlook')}
          </StatusLine>
        )}
        {valid && provider === 'other' && (
          <StatusLine tone="info" icon="info">
            {tm('connect.provider.other')}
          </StatusLine>
        )}
      </form>
    </Frame>
  );
}

function PasswordStep({
  address,
  onBack,
  done,
}: {
  address: string;
  onBack: () => void;
  done: () => void;
}) {
  const { t } = useT('mailSetup');
  const { t: tm } = useT('mail');
  const provider = providerOf(address);
  const plain = provider === 'rambler';
  const needHost = provider === 'other';
  const [password, setPassword] = useState('');
  const [host, setHost] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ code: MailErrorCode; detail?: string } | null>(null);
  const items = t(`password.steps.${provider}`, { returnObjects: true }) as NumStep[];
  const links = LINKS[provider] ?? [];
  const ready = password !== '' && (!needHost || host.trim() !== '');
  const extra = (i: number) =>
    items[i]?.link && links[i] ? (
      <div className="row">
        <Button kind="ghost" icon="link" href={links[i]}>
          {items[i].link}
        </Button>
      </div>
    ) : null;
  const login = async () => {
    if (!ready || busy) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const secret = needHost || plain ? password : password.replaceAll(/\s+/g, '');
      const r = await helper.login(address, secret, needHost ? host.trim() : undefined);
      setPassword('');
      connected(r.address);
      done();
    } catch (error_) {
      setError({ code: mailErrorCode(error_), detail: mailErrorDetail(error_) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Frame
      step="password"
      title={plain ? t('password.titlePlain') : t('password.title')}
      text={plain ? t('password.textPlain') : t('password.text')}
      onBack={onBack}
      next={
        <Button size="md" disabled={!ready} loading={busy} type="submit" form="mail-password">
          {busy ? t('password.connecting') : t('password.connect')}
        </Button>
      }
    >
      <Steps items={items} extra={extra} />
      <form
        id="mail-password"
        className="stack-12"
        onSubmit={(e) => {
          e.preventDefault();
          void login();
        }}
      >
        <Field label={tm('connect.address')} value={address} readOnly />
        {needHost && (
          <Field
            label={tm('connect.host')}
            hint={tm('connect.hostHint')}
            value={host}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setHost(e.target.value)}
          />
        )}
        <Field
          label={plain ? t('password.labelPlain') : t('password.label')}
          type="password"
          autoComplete="off"
          autoFocus
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setError(null);
          }}
        />
        {error && (
          <ErrorLine
            text={[
              tm(`errors.${error.code}`),
              error.detail && tm('connect.said', { text: error.detail }),
            ]
              .filter(Boolean)
              .join(' ')}
          />
        )}
      </form>
    </Frame>
  );
}

function DoneStep() {
  const { t } = useT('mailSetup');
  const navigate = useNavigate();
  return (
    <Frame
      step="done"
      title={t('done.title')}
      text={t('done.text')}
      next={
        <div className="row-wrap">
          <Button size="md" kind="transparent" to="/today">
            {t('done.later')}
          </Button>
          <Button
            size="md"
            onClick={() => {
              void navigate({ to: '/mail/collect' });
            }}
          >
            {t('done.collect')}
          </Button>
        </div>
      }
    >
      <p data-text-style="body-sm" className="muted">
        {t('done.laterHint')}
      </p>
    </Frame>
  );
}
