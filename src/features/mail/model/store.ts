import { logSend } from '@/features/privacy/model/outbox';
import { createStore, useStore } from '@/shared/lib/store';
import { readStored } from '@/shared/lib/storage';

export type MailStatus = 'connected' | 'none' | 'expired';
export interface MailState { status: MailStatus; address: string; connectedAt?: string; lastCheck: string; background: boolean; forwardFrom?: string }
export const mailStore = createStore<MailState>({ status: 'none', address: '', lastCheck: '', background: true }, 'mail');
// Up to 0.7 the mailbox state was a demo switch. Taken from there once, if the mailbox has none of its own yet.
const before = readStored<{ mail?: MailStatus }>('demo', {}).mail;
if (before && !readStored<Partial<MailState>>('mail', {}).status) mailStore.set((s) => ({ ...s, status: before }));
export const useMail = <S,>(select: (s: MailState) => S) => useStore(mailStore, select);

export type MailKind = 'gmail' | 'outlook' | 'forward' | 'unknown';
export function detect(address: string): MailKind {
  const d = address.split('@')[1]?.toLowerCase() ?? '';
  if (!d) return 'unknown';
  if (/gmail\.com|googlemail\.com/.test(d)) return 'gmail';
  if (/outlook\.|hotmail\.|live\.|office365/.test(d)) return 'outlook';
  if (/yandex\.|ya\.ru|mail\.ru|bk\.ru|inbox\.ru|list\.ru|icloud\.com|me\.com|rambler\./.test(d)) return 'forward';
  return 'gmail';
}
/** The mailbox Callback reads and the account that grants access: Gmail through Google, Outlook through Microsoft. */
export const mailboxName = (address: string) => (detect(address) === 'outlook' ? 'Outlook' : 'Gmail');
export const accountName = (address: string) => (detect(address) === 'outlook' ? 'Microsoft' : 'Google');

/** Callback keeps no letter text, so «Открыть письмо» searches the mailbox. Only Gmail has a stable search link. */
export function mailSearchUrl(address: string, q: string): string | undefined {
  return detect(address) === 'gmail' ? `https://mail.google.com/mail/u/0/#search/${encodeURIComponent(q)}` : undefined;
}

export const providerName = (address: string) => {
  const d = address.split('@')[1]?.toLowerCase() ?? '';
  if (/yandex|ya\.ru/.test(d)) return 'Яндекс Почты';
  if (/mail\.ru|bk\.ru|inbox\.ru|list\.ru/.test(d)) return 'Mail.ru';
  if (/icloud|me\.com/.test(d)) return 'iCloud';
  return d;
};

export function connected(address: string) {
  mailStore.set((s) => ({ ...s, status: 'connected', address, connectedAt: new Date().toISOString(), lastCheck: new Date().toISOString() }));
}
export function revoke() { mailStore.set((s) => ({ ...s, status: 'none' })); }
export const setMailStatus = (status: MailStatus) => mailStore.set((s) => ({ ...s, status }));
export const setBackground = (background: boolean) => mailStore.set((s) => ({ ...s, background }));
export const markChecked = () => {
  mailStore.set((s) => ({ ...s, lastCheck: new Date().toISOString() }));
  // F-37: the mailbox request goes from the browser straight to Google or Microsoft.
  logSend({ kind: 'mailCheck', to: { name: mailboxName(mailStore.get().address) }, removed: [], sent: 'Запрос новых писем от работодателей, только чтение' });
};
