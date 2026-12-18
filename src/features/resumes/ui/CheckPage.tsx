import { useState } from 'react';
import { BareFrame, Button, Card, StatusLine, TextAreaField } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { checkText } from '../model/honesty';
import type { HonestyFinding } from '../model/honesty';
import { HonestyReport } from './HonestyReport';

export function CheckPage() {
  const { t } = useT('resumes');
  const [text, setText] = useState('');
  const [found, setFound] = useState<HonestyFinding[] | null>(null);
  return (
    <BareFrame home="/welcome">
      <h1 data-text-style="heading-lg" data-page-title tabIndex={-1}>
        {t('honesty.pageTitle')}
      </h1>
      <p data-text-style="body" className="muted">
        {t('honesty.pageText')}
      </p>
      <Card gap={16}>
        <TextAreaField
          label={t('honesty.paste')}
          placeholder={t('honesty.pastePh')}
          value={text}
          onChange={(v) => {
            setText(v);
            setFound(null);
          }}
          rows={10}
        />
        <div className="row-wrap">
          <Button
            size="md"
            icon="search"
            disabled={!text.trim()}
            onClick={() => setFound(checkText(text))}
          >
            {t('honesty.run')}
          </Button>
          <span data-text-style="body-sm" className="muted">
            {t('honesty.local')}
          </span>
        </div>
      </Card>
      {found && (
        <Card title={t('honesty.result', { count: found.length })} gap={12}>
          <HonestyReport findings={found} />
          <p data-text-style="body-sm" className="muted">
            {t('honesty.note')}
          </p>
        </Card>
      )}
      {found && (
        <StatusLine tone="info" icon="spark" action={{ label: t('honesty.cta'), to: '/start' }}>
          {t('honesty.ctaText')}
        </StatusLine>
      )}
    </BareFrame>
  );
}
