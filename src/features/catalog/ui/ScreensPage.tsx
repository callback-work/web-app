import { useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Card, PageHeader } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { DEMO_DEFAULTS, setDemo } from '@/shared/lib/demo';
import { setMailStatus } from '@/features/mail/model/store';
import { SCREENS } from '../constants/screens';
import type { ScreenState } from '../constants/screens';

export function ScreensPage() {
  const { t, i18n } = useT('catalog');
  const en = i18n.language === 'en';
  const navigate = useNavigate();
  const qc = useQueryClient();
  const open = (to: string, search?: Record<string, unknown>, demo?: ScreenState['demo']) => {
    const { mail, ...rest } = demo ?? {};
    setDemo({ ...DEMO_DEFAULTS, ...rest });
    if (mail) {
      setMailStatus(mail);
    }
    void qc.resetQueries();
    void navigate({ to, search: (search ?? {}) as never });
  };
  return (
    <div className="stack-24">
      <PageHeader
        title={t('screens.title')}
        sub={t('screens.sub')}
        actions={
          <Button
            size="md"
            kind="ghost"
            onClick={() => {
              setDemo(DEMO_DEFAULTS);
              void qc.resetQueries();
            }}
          >
            {t('screens.reset')}
          </Button>
        }
      />
      {SCREENS.map((g) => (
        <Card key={g.ru} title={en ? g.en : g.ru} gap={4}>
          <ul className="clean-list">
            {g.items.map((s) => (
              <li key={s.id} className="cb-screen-row">
                <span data-text-style="label" className="mono muted">
                  {s.id}
                </span>
                <span data-text-style="body">{en ? s.en : s.ru}</span>
                <span className="row-wrap">
                  <Button kind="ghost" onClick={() => open(s.to, s.search)}>
                    {t('screens.main')}
                  </Button>
                  {s.states?.map((st) => (
                    <Button
                      key={st.ru}
                      kind="transparent"
                      onClick={() => open(st.to ?? s.to, st.search ?? s.search, st.demo)}
                    >
                      {en ? st.en : st.ru}
                    </Button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
