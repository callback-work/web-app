import { logAdaptation } from '@/features/privacy/model/outbox';
import { useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Badge, Button, Card, ErrorLine, ListRow, ProgressSteps, TileIcon } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { demoStore } from '@/shared/lib/demo';
import { OtherModelDialog } from '@/features/models';
import { saveSession, type Session } from '../model/store';
import { buildEdits } from '../model/generate';
import type { Resume, Vacancy } from '@/shared/model/types';
import { Flow } from './Flow';

const STEP_MS = 900;

/** A-03: concrete steps instead of «Загрузка…». Ready parts appear as they come. */
export function GenerateStep() {
  return <Flow step={2}>{({ v, r, s }) => <Generate key={v.id} v={v} r={r} s={s} />}</Flow>;
}

function Generate({ v, r, s }: { v: Vacancy; r: Resume; s: Session }) {
  const { t } = useT('adaptation');
  const navigate = useNavigate();
  const steps = t('gen.steps', { returnObjects: true }) as string[];
  const [step, setStep] = useState(0);
  const [failed, setFailed] = useState(false);
  const [run, setRun] = useState(0);
  const [modelOpen, setModelOpen] = useState(false);

  useEffect(() => {
    setStep(0); setFailed(false);
    const fail = ['error', 'offline'].includes(demoStore.get().screen) && run === 0;
    const id = setInterval(() => {
      setStep((n) => {
        if (fail && n === 1) { clearInterval(id); setFailed(true); return n; }
        if (n + 1 >= steps.length) {
          clearInterval(id);
          saveSession({ ...s, ...buildEdits(v, r, s), generatedAt: new Date().toISOString(), ahead: false });
          logAdaptation(v, r);
          setTimeout(() => void navigate({ to: `/adapt/${v.id}/package` }), 500);
          return steps.length;
        }
        return n + 1;
      });
    }, STEP_MS);
    return () => clearInterval(id);
  }, [run]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="cb-narrow">
      <Card gap={18}>
        <h2 data-text-style="heading-sm">{failed ? t('gen.failTitle') : t('gen.title')}</h2>
        {failed ? <ErrorLine text={t('gen.fail')} /> : <p data-text-style="body" className="muted">{t('gen.text')}</p>}
        <ProgressSteps steps={steps} current={step} failed={failed} spin={!failed} />
        {step > 1 && !failed && (
          <div className="stack-8">
            <span data-text-style="label" className="muted">{t('gen.ready')}</span>
            <ListRow left={<TileIcon name="doc" />} title={`${r.experience[0]?.role ?? ''}, ${r.experience[0]?.company ?? ''}`} sub={v.gaps[0]?.text ?? v.title} right={<Badge variant="success">{t('common:done')}</Badge>} last />
          </div>
        )}
        <div className="row-wrap">
          {failed ? <>
            <Button size="md" icon="refresh" onClick={() => setRun((n) => n + 1)}>{t('gen.retry')}</Button>
            <Button size="md" kind="ghost" icon="cpu" onClick={() => setModelOpen(true)}>{t('gen.otherModel')}</Button>
          </> : <Button size="md" kind="transparent" to={`/adapt/${v.id}/questions`}>{t('gen.cancel')}</Button>}
        </div>
      </Card>
      <OtherModelDialog open={modelOpen} onClose={() => setModelOpen(false)} onPick={() => { setModelOpen(false); setRun((n) => n + 1); }} />
    </div>
  );
}
