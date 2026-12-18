import { useEffect, useEffectEvent, useState } from 'react';
import { Button, Card, ErrorLine, ProgressSteps, StatusLine } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { NoModelLine } from '@/features/models/ui/NoModelLine';
import { OtherModelDialog } from '@/features/models/ui/OtherModelDialog';
import { useModelReady } from '@/features/models/model/store';
import type { Resume, Vacancy } from '@/shared/model/types';
import { startGenerate, stopGenerate, useRun } from '../model/run';
import { Flow } from './Flow';

export function GenerateStep() {
  return <Flow step={2}>{({ v, r }) => <Generate key={v.id} v={v} r={r} />}</Flow>;
}

function Generate({ v, r }: { v: Vacancy; r: Resume }) {
  const { t } = useT('adaptation');
  const steps = t('gen.steps', { returnObjects: true }) as string[];
  const model = useModelReady();
  const run = useRun(v.id);
  const [modelOpen, setModelOpen] = useState(false);
  const begin = useEffectEvent(() => {
    if (model && !run) {
      startGenerate(v, r);
    }
  });
  useEffect(() => {
    begin();
  }, [model]);

  const error = run?.error;
  const failed = error !== undefined && error !== '' && error !== 'nomodel';
  const edits = run?.edits ?? 0;
  const retry = (via?: string) => {
    stopGenerate(v.id);
    startGenerate(v, r, via);
  };
  return (
    <div className="cb-narrow">
      <Card gap={18}>
        <h2 data-text-style="heading-sm">{failed ? t('gen.failTitle') : t('gen.title')}</h2>
        {!model || error === 'nomodel' ? (
          <NoModelLine />
        ) : failed ? (
          <ErrorLine
            text={t(
              ['timeout', 'network', 'limit', 'denied'].includes(error)
                ? `gen.why.${error}`
                : 'gen.fail',
            )}
          />
        ) : (
          <p data-text-style="body" className="muted">
            {t('gen.text')}
          </p>
        )}
        {model && (
          <ProgressSteps steps={steps} current={run?.step ?? 0} failed={failed} spin={!failed} />
        )}
        {!failed && edits > 0 && (
          <StatusLine tone="neutral" icon="doc">
            {t('gen.edits', { count: edits })}
          </StatusLine>
        )}
        <div className="row-wrap">
          {failed ? (
            <>
              <Button size="md" icon="refresh" onClick={() => retry()}>
                {t('gen.retry')}
              </Button>
              <Button size="md" kind="ghost" icon="cpu" onClick={() => setModelOpen(true)}>
                {t('gen.otherModel')}
              </Button>
            </>
          ) : (
            <Button
              size="md"
              kind="transparent"
              to={`/adapt/${v.id}/questions`}
              onClick={() => stopGenerate(v.id)}
            >
              {t('gen.cancel')}
            </Button>
          )}
        </div>
      </Card>
      <OtherModelDialog
        open={modelOpen}
        onClose={() => setModelOpen(false)}
        onPick={(via) => {
          setModelOpen(false);
          retry(via);
        }}
      />
    </div>
  );
}
