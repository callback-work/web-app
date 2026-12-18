import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Button, Card, Empty, TextAreaField } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { saveSession } from '../model/store';
import type { Answer, Session } from '../model/store';
import type { Vacancy } from '@/shared/model/types';
import { Flow } from './Flow';

export function QuestionsStep() {
  return <Flow step={1}>{({ v, s }) => <Questions key={v.id} v={v} s={s} />}</Flow>;
}

function Questions({ v, s }: { v: Vacancy; s: Session }) {
  const { t } = useT('adaptation');
  const navigate = useNavigate();
  const gaps = v.gaps.map((g) => g.text);
  const firstOpen = Math.max(
    0,
    gaps.findIndex((g) => !s.answers[g]),
  );
  const [i, setI] = useState(Object.keys(s.answers).length >= gaps.length ? 0 : firstOpen);
  const [yesOpen, setYesOpen] = useState(false);
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const [showNone, setShowNone] = useState(false);
  const gap = gaps[i];

  const answer = (a: Answer) => {
    const next = { ...s, answers: { ...s.answers, [gap]: a } };
    saveSession(next);
    setYesOpen(false);
    setText('');
    setTried(false);
    if (i + 1 < gaps.length) {
      setI(i + 1);
      return;
    }
    const allNo = gaps.every((g) => next.answers[g]?.kind !== 'yes');
    if (allNo) {
      setShowNone(true);
    } else {
      void navigate({ to: `/adapt/${v.id}/generate` });
    }
  };

  if (showNone) {
    return (
      <Card>
        <Empty
          icon="info"
          title={t('q.none.title')}
          text={t('q.none.text')}
          actions={
            <>
              <Button size="md" to={`/adapt/${v.id}/generate`}>
                {t('q.none.build')}
              </Button>
              <Button
                size="md"
                kind="ghost"
                onClick={() => {
                  setShowNone(false);
                  setI(0);
                }}
              >
                {t('q.none.back')}
              </Button>
            </>
          }
        />
      </Card>
    );
  }
  const prev = s.answers[gap];
  return (
    <div className="cb-narrow stack-24">
      <div className="row">
        <span data-text-style="body-sm" className="muted" aria-live="polite">
          {t('q.counter', { n: i + 1, total: gaps.length })}
        </span>
        <span aria-hidden="true" className="cb-dots">
          {gaps.map((g, k) => (
            <span key={g} data-on={k <= i || undefined} data-now={k === i || undefined} />
          ))}
        </span>
      </div>
      <Card gap={16}>
        <h2 data-text-style="heading-sm">{t('q.title', { gap })}</h2>
        <p data-text-style="body" className="muted">
          {t('q.context', { gap })}
        </p>
        {prev && !yesOpen && (
          <p data-text-style="body-sm" className="muted">
            {t(`q.answered.${prev.kind}`)}
            {prev.kind === 'yes' ? `: ${prev.text}` : ''}
          </p>
        )}
        {yesOpen && (
          <TextAreaField
            label={t('q.detail')}
            value={text}
            onChange={(next) => setText(next)}
            rows={3}
            hint={t('q.detailHint')}
            error={tried && text.trim().length < 3 ? t('q.required') : undefined}
          />
        )}
        <div className="row-wrap">
          {yesOpen ? (
            <>
              <Button
                size="md"
                onClick={() => {
                  setTried(true);
                  if (text.trim().length >= 3) {
                    answer({ kind: 'yes', text: text.trim() });
                  }
                }}
              >
                {t('q.saveNext')}
              </Button>
              <Button size="md" kind="transparent" onClick={() => setYesOpen(false)}>
                {t('common:cancel')}
              </Button>
            </>
          ) : (
            <>
              <Button
                size="md"
                onClick={() => {
                  setYesOpen(true);
                  setText(prev?.kind === 'yes' ? prev.text : '');
                }}
              >
                {t('q.yes')}
              </Button>
              <Button size="md" kind="ghost" onClick={() => answer({ kind: 'no' })}>
                {t('q.no')}
              </Button>
              <Button size="md" kind="transparent" onClick={() => answer({ kind: 'skip' })}>
                {t('q.skip')}
              </Button>
            </>
          )}
        </div>
      </Card>
      <div className="row">
        <Button
          size="md"
          kind="transparent"
          icon="back"
          onClick={() => {
            if (i) {
              setI(i - 1);
            } else {
              void navigate({ to: `/adapt/${v.id}` });
            }
          }}
        >
          {t('q.back')}
        </Button>
      </div>
    </div>
  );
}
