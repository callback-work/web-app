import { useState } from 'react';
import {
  Badge,
  Button,
  Card,
  InfoRow,
  Modal,
  NavList,
  NavRow,
  StatusLine,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { useExtension } from '@/features/extension/model/presence';
import type { Board } from '@/shared/model/types';
import { BOARDS, disconnect, reconnect, SETUP, useSetup, useTurnedOn } from '../model/sources';
import type { BoardInfo } from '../model/sources';
import { SourceIcon } from './SourceIcon';
import { SetupDialog } from './SetupDialog';

export function SourcesSettings() {
  const { t } = useT('sources');
  const ext = useExtension().installed;
  const on = useTurnedOn();
  const [setup, setSetup] = useState<Board>();
  const [manage, setManage] = useState<Board>();
  const connected = BOARDS.filter((b) => on.includes(b.id));
  const rest = (region: BoardInfo['region']) =>
    BOARDS.filter((b) => b.region === region && !on.includes(b.id));
  return (
    <>
      <Card title={t('title')} gap={12}>
        <p data-text-style="body" className="muted">
          {t('text')}
        </p>
        {!ext && (
          <StatusLine tone="info" icon="puzzle" action={{ label: t('ext'), to: '/extension' }}>
            {t('noExt')}
          </StatusLine>
        )}
      </Card>
      {connected.length > 0 && (
        <Card title={t('connected')} gap={8}>
          <div className="cb-sources">
            <NavList>
              {connected.map((b, i) => (
                <ConnectedRow
                  key={b.id}
                  b={b}
                  last={i === connected.length - 1}
                  onOpen={() => setManage(b.id)}
                  onSetup={() => setSetup(b.id)}
                />
              ))}
            </NavList>
          </div>
        </Card>
      )}
      {(['ru', 'world'] as const).map(
        (r) =>
          rest(r).length > 0 && (
            <Card key={r} title={t(`region.${r}`)} gap={8}>
              <div className="cb-sources">
                <NavList>
                  {rest(r).map((b, i, all) => (
                    <NavRow
                      key={b.id}
                      left={<SourceIcon id={b.id} />}
                      title={t(`name.${b.id}`)}
                      sub={`${b.site} · ${b.can.map((c) => t(`can.${c}`)).join(', ')}`}
                      meta={
                        <span data-text-style="label" className="cb-source-cta">
                          {t('connect')}
                        </span>
                      }
                      onClick={() => setSetup(b.id)}
                      last={i === all.length - 1}
                    />
                  ))}
                </NavList>
              </div>
            </Card>
          ),
      )}
      <p data-text-style="body-sm" className="muted">
        {t('note')}
      </p>
      {setup && <SetupDialog key={setup} id={setup} onClose={() => setSetup(undefined)} />}
      {manage && (
        <ManageDialog
          id={manage}
          onClose={() => setManage(undefined)}
          onChange={() => {
            setManage(undefined);
            setSetup(manage);
          }}
        />
      )}
    </>
  );
}

function ConnectedRow({
  b,
  last,
  onOpen,
  onSetup,
}: {
  b: BoardInfo;
  last: boolean;
  onOpen: () => void;
  onSetup: () => void;
}) {
  const { t } = useT('sources');
  const s = useSetup(b.id);
  if (!s) {
    return (
      <NavRow
        left={<SourceIcon id={b.id} />}
        title={t(`name.${b.id}`)}
        sub={t('status.neededText')}
        meta={<Badge variant="warning">{t('status.needed')}</Badge>}
        onClick={onSetup}
        last={last}
      />
    );
  }
  const sub = [
    s.site,
    s.place,
    s.channels?.length ? t('status.channels', { count: s.channels.length }) : '',
    ...s.imports.map((k) => t(`setup.import.${k}`).toLowerCase()),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <NavRow
      left={<SourceIcon id={b.id} />}
      title={t(`name.${b.id}`)}
      sub={sub}
      meta={<Badge variant="success">{t('status.on')}</Badge>}
      onClick={onOpen}
      last={last}
    />
  );
}

function ManageDialog({
  id,
  onClose,
  onChange,
}: {
  id: Board;
  onClose: () => void;
  onChange: () => void;
}) {
  const { t } = useT('sources');
  const f = useFormat();
  const s = useSetup(id);
  const b = BOARDS.find((x) => x.id === id);
  const name = t(`name.${id}`);
  if (!s || !b) {
    return null;
  }
  const onOff = () => {
    disconnect(id);
    toast(t('setup.off', { name }), {
      action: { label: t('common:undo'), onClick: () => reconnect(id) },
    });
    onClose();
  };
  const rows = [
    ...s.imports.map((k) => ({
      icon: 'check' as const,
      title: t(`setup.import.${k}`),
      text: t(`setup.importText.${id}.${k}`),
    })),
    ...(s.channels?.length
      ? [{ icon: 'send' as const, title: t('setup.channels.label'), text: s.channels.join(', ') }]
      : []),
    ...(s.keywords?.length
      ? [
          {
            icon: 'search' as const,
            title: t('setup.channels.keywords'),
            text: s.keywords.join(', '),
          },
        ]
      : []),
    ...(s.place
      ? [
          {
            icon: 'globe' as const,
            title: SETUP[id].place === 'city' ? t('setup.city') : t('setup.location'),
            text: s.place,
          },
        ]
      : []),
    ...(s.site ? [{ icon: 'link' as const, title: t('setup.site'), text: s.site }] : []),
  ];
  return (
    <Modal
      open
      onClose={onClose}
      width={520}
      title={
        <span className="row" style={{ gap: 12 }}>
          <SourceIcon id={id} />
          {name}
        </span>
      }
      sub={t('manage.since', { date: f.day(s.at), site: b.site })}
      footer={
        <>
          <Button
            kind="transparent"
            tone="negative"
            size="md"
            onClick={onOff}
            style={{ marginInlineEnd: 'auto' }}
          >
            {t('manage.off')}
          </Button>
          <Button size="md" onClick={onChange}>
            {t('manage.change')}
          </Button>
        </>
      }
    >
      <div>
        {rows.map((r, i) => (
          <InfoRow
            key={r.title}
            icon={r.icon}
            title={r.title}
            text={r.text}
            last={i === rows.length - 1}
          />
        ))}
      </div>
    </Modal>
  );
}
