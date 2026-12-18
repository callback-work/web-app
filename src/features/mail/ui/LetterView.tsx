import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, ErrorLine, Modal, StatusLine } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { helper, mailErrorCode } from '../model/helper';
import type { Letter } from '../model/helper';
import { useMail } from '../model/store';

const STYLE =
  'body{margin:16px;font:14px/1.5 -apple-system,"Segoe UI",Roboto,sans-serif;color:#171e24;background:#fff;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%}';

function page(html: string, images: boolean) {
  const img = images ? 'img-src https: data:' : 'img-src data:';
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:; ${img}"><base target="_blank"><style>${STYLE}</style></head><body>${html}</body></html>`;
}

function Body({ letter }: { letter: Letter }) {
  const { t } = useT('mail');
  const [images, setImages] = useState(false);
  if (!letter.html) {
    return (
      <div data-text-style="body" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
        {letter.text}
      </div>
    );
  }
  return (
    <div className="stack-12">
      {!images && /<img\s/i.test(letter.html) && (
        <StatusLine
          tone="neutral"
          icon="eyeOff"
          action={{ label: t('letter.images'), onClick: () => setImages(true) }}
        >
          {t('letter.imagesNote')}
        </StatusLine>
      )}
      <iframe
        title={t('letter.frame')}
        sandbox="allow-popups allow-popups-to-escape-sandbox"
        srcDoc={page(letter.html, images)}
        style={{ width: '100%', height: '60vh', border: 0, borderRadius: 12, background: '#fff' }}
      />
    </div>
  );
}

export function LetterDialog({
  id,
  open,
  onClose,
}: {
  id: string;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useT('mail');
  const f = useFormat();
  const address = useMail((s) => s.address);
  const q = useQuery({
    queryKey: ['mail-letter', address, id],
    queryFn: async () => helper.get(address, id),
    enabled: open && Boolean(address),
    retry: false,
    gcTime: 0,
    staleTime: 0,
  });
  const l = q.data;
  const sub = l
    ? [
        l.from.name ? `${l.from.name} <${l.from.address}>` : l.from.address,
        l.date && f.dayTime(l.date),
      ]
        .filter(Boolean)
        .join(' · ')
    : undefined;
  return (
    <Modal
      open={open}
      onClose={onClose}
      width={760}
      title={l ? l.subject || t('letter.noSubject') : t('letter.title')}
      sub={sub}
      footer={
        <Button size="md" kind="ghost" onClick={onClose}>
          {t('letter.close')}
        </Button>
      }
    >
      {q.isPending && (
        <StatusLine tone="neutral" busy>
          {t('letter.loading')}
        </StatusLine>
      )}
      {q.error && (
        <ErrorLine
          text={t(`errors.${mailErrorCode(q.error)}`)}
          onRetry={() => {
            void q.refetch();
          }}
          retryLabel={t('letter.retry')}
        />
      )}
      {l && <Body letter={l} />}
    </Modal>
  );
}

export function OpenLetterButton({
  id,
  kind = 'transparent',
  size,
}: {
  id?: string;
  kind?: 'ghost' | 'transparent';
  size?: 'sm' | 'md';
}) {
  const { t } = useT('mail');
  const [open, setOpen] = useState(false);
  const on = useMail((s) => s.status !== 'none');
  if (!id || !on) {
    return null;
  }
  return (
    <>
      <Button kind={kind} size={size} icon="mail" onClick={() => setOpen(true)}>
        {t('letter.open')}
      </Button>
      <LetterDialog id={id} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
