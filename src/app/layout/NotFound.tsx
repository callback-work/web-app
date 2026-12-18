import { useTranslation } from 'react-i18next';
import { Button, Empty } from '@/shared/ui';

export function NotFound() {
  const { t } = useTranslation('common');
  return (
    <main id="content" className="cb-bare-inner">
      <h1 className="sr-only" data-page-title>
        {t('notFound.title')}
      </h1>
      <Empty
        icon="search"
        title={t('notFound.title')}
        text={t('notFound.text')}
        actions={
          <>
            <Button size="md" to="/today">
              {t('nav.today')}
            </Button>
            <Button size="md" kind="ghost" to="/screens">
              {t('demo.screens')}
            </Button>
          </>
        }
      />
    </main>
  );
}
