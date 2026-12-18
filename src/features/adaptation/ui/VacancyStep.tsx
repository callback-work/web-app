import { useNavigate, useSearch } from '@tanstack/react-router';
import { Avatar, Button, Card, Empty, InfoRow, SelectField, StatusLine } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { useDemo } from '@/shared/lib/demo';
import { placeLine } from '@/features/vacancies/ui/VacanciesPage';
import { Score } from '@/features/vacancies/ui/Score';
import { dropSession, FREE_LIMIT, saveSession, useAdaptation, usedThisMonth } from '../model/store';
import { Flow } from './Flow';

export function VacancyStep() {
  const { t } = useT('adaptation');
  const f = useFormat();
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { state?: 'limit' | 'exists' };
  const demo = useDemo();
  const used = useAdaptation(usedThisMonth);
  const left = Math.max(0, FREE_LIMIT - used);
  const limited = search.state === 'limit' || (demo.plan === 'free' && left === 0);

  return (
    <Flow step={0}>
      {({ v, r, s, resumes }) => {
        if (limited) {
          return (
            <Card>
              <Empty
                icon="lock"
                title={t('vacancy.limit.title')}
                text={t('vacancy.limit.text')}
                actions={
                  <>
                    <Button size="md" to="/plans">
                      {t('vacancy.limit.plans')}
                    </Button>
                    <Button size="md" kind="ghost" to={`/adapt/${v.id}/questions`}>
                      {t('vacancy.limit.answer')}
                    </Button>
                  </>
                }
              />
            </Card>
          );
        }
        const exists = s.generatedAt || search.state === 'exists';
        const total = v.matched.length + v.gaps.length;
        return (
          <>
            {exists && (
              <StatusLine
                tone="info"
                icon="doc"
                action={{ label: t('vacancy.openPackage'), to: `/adapt/${v.id}/package` }}
              >
                {t('vacancy.exists', { date: f.day(s.generatedAt ?? new Date()) })}
              </StatusLine>
            )}
            {demo.screen === 'offline' && (
              <StatusLine tone="warning" icon="wifi">
                {t('vacancy.offline')}
              </StatusLine>
            )}
            <div className="split">
              <Card title={t('vacancy.card')} gap={8}>
                <div className="row" style={{ gap: 16 }}>
                  <Avatar name={v.company} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div data-text-style="label-lg">{v.title}</div>
                    <div data-text-style="body-sm" className="muted">
                      {v.company} · {placeLine(v, t, f)}
                    </div>
                  </div>
                  <Score value={v.score} approx={v.quick} />
                </div>
                <div>
                  <InfoRow
                    icon="check"
                    title={t('vacancy.matched', { n: v.matched.length, total })}
                    text={f.list(v.matched)}
                  />
                  {v.gaps.length > 0 ? (
                    <InfoRow
                      icon="help"
                      title={t('vacancy.ask', { n: v.gaps.length })}
                      text={t('vacancy.askText', { list: f.list(v.gaps.map((g) => g.text)) })}
                      last
                    />
                  ) : (
                    <InfoRow
                      icon="check"
                      title={t('vacancy.noAsk')}
                      text={t('vacancy.noAskText')}
                      last
                    />
                  )}
                </div>
              </Card>
              <Card title={t('vacancy.source')} gap={16}>
                <SelectField
                  label={t('vacancy.resume')}
                  value={r.id}
                  onChange={(id) => saveSession({ ...s, resumeId: id })}
                  options={resumes.map((x) => ({ value: x.id, label: x.title }))}
                />
                {demo.plan === 'free' && (
                  <StatusLine tone="info" action={{ label: t('vacancy.plans'), to: '/plans' }}>
                    {t('vacancy.left', { n: left, total: FREE_LIMIT })}
                  </StatusLine>
                )}
              </Card>
            </div>
            <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
              {exists && (
                <Button
                  size="md"
                  kind="transparent"
                  onClick={() => {
                    dropSession(v.id);
                    saveSession({
                      vacancyId: v.id,
                      resumeId: r.id,
                      lang: s.lang,
                      answers: {},
                      edits: [],
                    });
                    void navigate({ to: `/adapt/${v.id}/questions` });
                  }}
                >
                  {t('vacancy.newVersion')}
                </Button>
              )}
              <Button size="md" kind="transparent" to={`/vacancies/${v.id}`}>
                {t('vacancy.back')}
              </Button>
              <Button
                size="md"
                onClick={() => {
                  saveSession(s);
                  void navigate({
                    to: v.gaps.length > 0 ? `/adapt/${v.id}/questions` : `/adapt/${v.id}/generate`,
                  });
                }}
              >
                {t('vacancy.next')}
              </Button>
            </div>
          </>
        );
      }}
    </Flow>
  );
}
