import { useState } from 'react';
import { BareFrame, Button, Icon } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { BackupDialog } from './BackupDialog';

export function NoDataPage() {
  const { t } = useT('privacy');
  const [restore, setRestore] = useState(false);
  return (
    <BareFrame width={560} home="/welcome">
      <span className="muted">
        <Icon name="download" size="xl" />
      </span>
      <h1 data-text-style="heading-lg" data-page-title tabIndex={-1}>
        {t('nodata.title')}
      </h1>
      <p data-text-style="body" className="muted">
        {t('nodata.text')}
      </p>
      <div className="row-wrap">
        <Button size="md" icon="upload" onClick={() => setRestore(true)}>
          {t('nodata.restore')}
        </Button>
        <Button size="md" kind="ghost" to="/start">
          {t('nodata.fresh')}
        </Button>
        <Button size="md" kind="transparent" to="/help" search={{ support: true }}>
          {t('nodata.support')}
        </Button>
      </div>
      <BackupDialog open={restore} initial="restore" onClose={() => setRestore(false)} />
    </BareFrame>
  );
}
