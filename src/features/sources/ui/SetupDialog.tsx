import { useState } from 'react';
import {
  Button,
  CheckRows,
  ComboField,
  Field,
  Modal,
  SelectField,
  StatusLine,
  Stepper,
  TagEditor,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useExtension } from '@/features/extension/model/presence';
import { CITIES } from '@/shared/model/dictionaries';
import type { Board } from '@/shared/model/types';
import { useProfile } from '@/features/profile/model/store';
import { boardOf, connect, INDEED_SITES, SETUP, useSetup } from '../model/sources';
import type { BoardInfo, Import } from '../model/sources';
import { SourceIcon } from './SourceIcon';

type Step = 'login' | 'what' | 'done';
const COUNTRIES = [
  'Remote',
  'Germany',
  'Netherlands',
  'United Kingdom',
  'United States',
  'Canada',
  'United Arab Emirates',
  'Serbia',
  'Armenia',
  'Georgia',
  'Kazakhstan',
];

export function SetupDialog({ id, onClose }: { id: Board; onClose: () => void }) {
  const b = boardOf(id);
  return b ? <Setup id={id} b={b} onClose={onClose} /> : null;
}

function Setup({ id, b, onClose }: { id: Board; b: BoardInfo; onClose: () => void }) {
  const { t } = useT('sources');
  const spec = SETUP[id];
  const prev = useSetup(id);
  const profile = useProfile((p) => p);
  const ext = useExtension();
  const steps: Step[] = spec.login ? ['login', 'what', 'done'] : ['what', 'done'];
  const [step, setStep] = useState<Step>(steps[0]);
  const [checking, setChecking] = useState(false);
  const [signed, setSigned] = useState<boolean>();
  const [imports, setImports] = useState<Import[]>(prev?.imports ?? spec.imports);
  const [place, setPlace] = useState(prev?.place ?? (spec.place === 'city' ? profile.cities : ''));
  const [site, setSite] = useState(prev?.site ?? INDEED_SITES[0]);
  const [channels, setChannels] = useState<string[]>(prev?.channels ?? []);
  const [channel, setChannel] = useState('');
  const [keywords, setKeywords] = useState(prev?.keywords?.join(', ') ?? profile.roles.join(', '));
  const name = t(`name.${id}`);
  const n = steps.indexOf(step) + 1;

  const onCheck = () => {
    setChecking(true);
    setTimeout(() => {
      setChecking(false);
      setSigned(ext.has('sync'));
    }, 900);
  };
  const addChannel = () => {
    const c = channel
      .trim()
      .replace(/^(?:https?:\/\/)?t\.me\//, '@')
      .replace(/^(?!@)/, '@');
    if (c.length > 1 && !channels.includes(c)) {
      setChannels([...channels, c]);
    }
    setChannel('');
  };
  const ready =
    step !== 'what' ||
    (spec.channels ? channels.length > 0 : imports.length > 0 || spec.imports.length === 0);
  const finish = () => {
    connect(id, {
      imports,
      place: place || undefined,
      site: spec.indeedSite ? site : undefined,
      channels: spec.channels ? channels : undefined,
      keywords: spec.channels
        ? keywords
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined,
    });
    toast(t('setup.connected', { name }), { tone: 'success' });
    onClose();
  };
  const onNext = () => (step === 'done' ? finish() : setStep(steps[n]));

  return (
    <Modal
      open
      onClose={onClose}
      width={560}
      title={
        <span className="row" style={{ gap: 12 }}>
          <SourceIcon id={id} />
          {t('setup.title', { name })}
        </span>
      }
      footer={
        <>
          {n > 1 ? (
            <Button kind="ghost" size="md" onClick={() => setStep(steps[n - 2])}>
              {t('setup.back')}
            </Button>
          ) : (
            <Button kind="ghost" size="md" onClick={onClose}>
              {t('common:cancel')}
            </Button>
          )}
          <Button size="md" disabled={(step === 'login' && !signed) || !ready} onClick={onNext}>
            {step === 'done' ? t('setup.connect') : t('setup.next')}
          </Button>
        </>
      }
    >
      <Stepper
        label={t('setup.step', { n, of: steps.length })}
        current={n - 1}
        steps={steps.map((x) => t(`setup.steps.${x === 'what' && spec.channels ? 'channels' : x}`))}
      />
      {step === 'login' && (
        <>
          <ol className="clean-list">
            <li className="cb-num-step">
              <span className="cb-task-n" data-text-style="label">
                1
              </span>
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <span data-text-style="body">{t('setup.login.one', { site: b.site })}</span>
                <Button kind="ghost" icon="link" href={`https://${b.site}`}>
                  {t('setup.login.open', { site: b.site })}
                </Button>
              </div>
            </li>
            <li className="cb-num-step">
              <span className="cb-task-n" data-text-style="label">
                2
              </span>
              <span data-text-style="body">{t('setup.login.two')}</span>
            </li>
            <li className="cb-num-step" data-last>
              <span className="cb-task-n" data-text-style="label">
                3
              </span>
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <span data-text-style="body">{t('setup.login.three')}</span>
                <Button kind="ghost" icon="check" loading={checking} onClick={onCheck}>
                  {t('setup.login.check')}
                </Button>
              </div>
            </li>
          </ol>
          {signed === true && (
            <StatusLine tone="success" icon="check">
              {t('setup.login.ok', { site: b.site })}
            </StatusLine>
          )}
          {signed === false &&
            (ext.installed ? (
              <StatusLine tone="info">{t('setup.login.later', { site: b.site })}</StatusLine>
            ) : (
              <StatusLine tone="warning" action={{ label: t('setup.login.ext'), to: '/extension' }}>
                {t('setup.login.noExt')}
              </StatusLine>
            ))}
          <p data-text-style="body-sm" className="muted">
            {t('setup.login.note')}
          </p>
        </>
      )}

      {step === 'what' && (
        <>
          {spec.imports.length > 0 && (
            <CheckRows<Import>
              label={t('setup.what.label')}
              value={imports}
              onChange={(v) => setImports(v)}
              items={spec.imports.map((k) => ({
                value: k,
                title: t(`setup.import.${k}`),
                text: t(`setup.importText.${id}.${k}`),
              }))}
            />
          )}
          {spec.indeedSite && (
            <SelectField<string>
              label={t('setup.site')}
              hint={t('setup.siteHint')}
              value={site}
              onChange={(v) => setSite(v)}
              options={INDEED_SITES.map((s) => ({ value: s, label: s }))}
            />
          )}
          {spec.place === 'city' && (
            <ComboField
              label={t('setup.city')}
              hint={t('setup.cityHint', { site: b.site })}
              value={place}
              onChange={(v) => setPlace(v)}
              options={CITIES}
              multi
            />
          )}
          {spec.place === 'location' && (
            <ComboField
              label={t('setup.location')}
              hint={t('setup.locationHint')}
              value={place}
              onChange={(v) => setPlace(v)}
              options={COUNTRIES}
              multi
            />
          )}
          {spec.channels && (
            <>
              <p data-text-style="body" className="muted">
                {t('setup.channels.text')}
              </p>
              {channels.length > 0 && (
                <TagEditor
                  label={t('setup.channels.label')}
                  values={channels}
                  removeLabel={(c) => t('setup.channels.remove', { c })}
                  onRemove={(c) => setChannels(channels.filter((x) => x !== c))}
                />
              )}
              <form
                className="row"
                style={{ alignItems: 'flex-end' }}
                onSubmit={(e) => {
                  e.preventDefault();
                  addChannel();
                }}
              >
                <div style={{ flex: 1 }}>
                  <Field
                    label={t('setup.channels.add')}
                    placeholder="@channel или t.me/channel"
                    value={channel}
                    onChange={(e) => setChannel(e.target.value)}
                  />
                </div>
                <Button kind="ghost" size="md" icon="plus" type="submit">
                  {t('setup.channels.addBtn')}
                </Button>
              </form>
              <ComboField
                label={t('setup.channels.keywords')}
                hint={t('setup.channels.keywordsHint')}
                value={keywords}
                onChange={(v) => setKeywords(v)}
                options={profile.roles}
                multi
              />
            </>
          )}
        </>
      )}

      {step === 'done' && (
        <>
          <p data-text-style="body">{t('setup.done.text', { name })}</p>
          <ul data-text-style="body" className="prose-list">
            {imports.map((k) => (
              <li key={k}>{t(`setup.will.${k}`, { site: b.site })}</li>
            ))}
            {spec.channels && <li>{t('setup.will.channels', { count: channels.length })}</li>}
            {place && <li>{t('setup.will.place', { place })}</li>}
            {b.can.includes('status') && <li>{t('setup.will.status', { site: b.site })}</li>}
          </ul>
          <p data-text-style="body-sm" className="muted">
            {t('setup.done.note')}
          </p>
        </>
      )}
    </Modal>
  );
}
