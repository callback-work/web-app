import { PageHeader, StatusLine, toast } from '@/shared/ui';
import type { IconName, LineTone } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { InterviewBanner } from '@/features/events/ui/InterviewBanner';
import { useApplications } from '@/features/tracker/model/useTracker';

export function StatusLinesPage() {
  const { t } = useT('catalog');
  const items = t('lines.items', { returnObjects: true }) as Array<{
    t: string;
    a: string;
    icon: IconName;
    tone: LineTone;
  }>;
  const app = useApplications().data?.find((a) => a.id === 'pixel');
  return (
    <div className="stack-24">
      <PageHeader title={t('lines.title')} back sub={t('lines.text')} />
      <div className="stack-12">
        {items.map((l) => (
          <StatusLine
            key={l.t}
            tone={l.tone}
            icon={l.icon}
            action={l.a ? { label: l.a, onClick: () => toast(l.a) } : undefined}
          >
            {l.t}
          </StatusLine>
        ))}
      </div>
      {app && (
        <>
          <h2 data-text-style="title-lg">{t('lines.banner')}</h2>
          <InterviewBanner app={app} />
        </>
      )}
    </div>
  );
}
