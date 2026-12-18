import { useEffect, useState } from 'react';
import { Button, CodeInput, Field, Modal, toast } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { setDemo } from '@/shared/lib/demo';

export function LoginDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useT('billing');
  const [email, setEmail] = useState('v.dodonov@gmail.com');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [left, setLeft] = useState(0);
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const id = left ? setTimeout(() => setLeft(left - 1), 1000) : undefined;
    return () => clearTimeout(id);
  }, [left]);
  const onSend = () => {
    setSent(true);
    setLeft(42);
    setExpired(false);
    setCode('');
  };
  const onSubmitCode = () => {
    const digits = code.replaceAll(/\D/g, '');
    if (digits.length !== 6) {
      return;
    }
    if (digits === '000000') {
      setExpired(true);
      setLeft(42);
      return;
    }
    setDemo({ plan: 'pro' });
    toast(t('login.done'), { tone: 'success' });
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('login.title')}
      sub={t('login.sub')}
      width={460}
      footer={
        <>
          <Button kind="ghost" size="md" onClick={onClose}>
            {t('common:cancel')}
          </Button>
          {sent ? (
            <Button
              size="md"
              disabled={code.replaceAll(/\D/g, '').length !== 6}
              onClick={onSubmitCode}
            >
              {t('login.submit')}
            </Button>
          ) : (
            <Button size="md" onClick={onSend}>
              {t('login.send')}
            </Button>
          )}
        </>
      }
    >
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (sent) {
            onSubmitCode();
          } else {
            onSend();
          }
        }}
      >
        <Field
          label={t('login.email')}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          readOnly={sent}
        />
        {sent && (
          <CodeInput
            label={t('login.code')}
            value={code}
            onChange={(v) => {
              setCode(v);
              setExpired(false);
            }}
            hint={expired ? undefined : left ? t('login.sent', { s: left }) : undefined}
            error={expired ? t('login.expired') : undefined}
          />
        )}
        {sent && !left && (
          <div className="row">
            <Button kind="ghost" onClick={onSend}>
              {t('login.resend')}
            </Button>
          </div>
        )}
        <div className="row">
          <Button kind="transparent" to="/letters" onClick={onClose}>
            {t('login.letters')}
          </Button>
        </div>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
