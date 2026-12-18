import type { ReactNode } from 'react';
import { useParams } from '@tanstack/react-router';
import { Card, Empty, Button, PageHeader, Skeleton, Stepper } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useVacancy } from '@/features/vacancies/model/useVacancies';
import { mainResume, useResumes } from '@/features/resumes/model/useResumes';
import type { Resume, Vacancy } from '@/shared/model/types';
import { getSession, useAdaptation } from '../model/store';
import type { Session } from '../model/store';

export interface FlowData {
  v: Vacancy;
  r: Resume;
  s: Session;
  resumes: Resume[];
}

export function Flow({
  step,
  renderActions,
  children,
}: {
  step: number;
  renderActions?: (d: FlowData) => ReactNode;
  children: (d: FlowData) => ReactNode;
}) {
  const { vacancyId } = useParams({ strict: false }) as { vacancyId: string };
  const { t } = useT('adaptation');
  const vq = useVacancy(vacancyId);
  const rq = useResumes();
  const stored = useAdaptation((st) => st.sessions[vacancyId]);
  const v = vq.data;
  const resumes = rq.data ?? [];
  const r = resumes.find((x) => x.id === stored?.resumeId) ?? mainResume(resumes);
  const s = stored ?? (r ? getSession(vacancyId, r.id) : undefined);
  const steps = t('steps', { returnObjects: true }) as string[];
  const data = v && r && s ? { v, r, s, resumes } : null;

  return (
    <div className="stack-24">
      <PageHeader
        back={`/vacancies/${vacancyId}`}
        title={v ? t('title', { company: v.company }) : <Skeleton w={320} h={32} />}
        sub={v ? `${v.company} · ${v.title}` : undefined}
        actions={data && renderActions?.(data)}
      />
      <Stepper steps={steps} current={step} label={t('stepsLabel')} />
      {vq.isError ? (
        <Card>
          <Empty
            icon="search"
            title={t('vacancies:detail.notFound.title')}
            text={t('vacancies:detail.notFound.text')}
            actions={
              <Button size="md" to="/vacancies">
                {t('vacancies:detail.notFound.back')}
              </Button>
            }
          />
        </Card>
      ) : rq.isSuccess && resumes.length === 0 ? (
        <Card>
          <Empty
            icon="doc"
            title={t('vacancy.noResume.title')}
            text={t('vacancy.noResume.text')}
            actions={
              <Button size="md" to="/resumes" search={{ add: true }}>
                {t('vacancy.noResume.add')}
              </Button>
            }
          />
        </Card>
      ) : data ? (
        children(data)
      ) : (
        <Card>
          <Skeleton h={120} r={16} />
        </Card>
      )}
    </div>
  );
}
