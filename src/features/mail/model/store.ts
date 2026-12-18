import { createStore, useStore } from '@/shared/lib/store';
import { readStored } from '@/shared/lib/storage';
import { helper } from './helper';

export type MailStatus = 'connected' | 'none' | 'expired';
export interface MailState { status: MailStatus; address: string; connectedAt?: string; lastCheck: string }
export const mailStore = createStore<MailState>({ status: 'none', address: '', lastCheck: '' }, 'mail');
const before = readStored<{ mail?: MailStatus }>('demo', {}).mail;
if (before && !readStored<Partial<MailState>>('mail', {}).status) mailStore.set((s) => ({ ...s, status: before }));
export const useMail = <S,>(select: (s: MailState) => S) => useStore(mailStore, select);

export type Provider = 'gmail' | 'yandex' | 'mailru' | 'icloud' | 'rambler' | 'yahoo' | 'outlook' | 'other';

const PROVIDERS: [RegExp, Provider][] = [
  [/^(gmail|googlemail)\.com$/, 'gmail'],
  [/^(yandex\.[a-z]+|ya\.ru)$/, 'yandex'],
  [/^(mail|bk|inbox|list|internet)\.ru$/, 'mailru'],
  [/^(icloud|me|mac)\.com$/, 'icloud'],
  [/^(rambler|lenta|ro)\.ru$/, 'rambler'],
  [/^yahoo\.[a-z.]+$/, 'yahoo'],
  [/^(outlook|hotmail|live|msn)\.[a-z.]+$/, 'outlook'],
];

export const domainOf = (address: string) => address.split('@')[1]?.trim().toLowerCase() ?? '';

export function providerOf(address: string): Provider {
  const d = domainOf(address);
  return PROVIDERS.find(([re]) => re.test(d))?.[1] ?? 'other';
}

const NAMES: Record<Provider, string> = { gmail: 'Gmail', yandex: 'Яндекс Почта', mailru: 'Mail.ru', icloud: 'iCloud', rambler: 'Рамблер', yahoo: 'Yahoo', outlook: 'Outlook', other: '' };
export const mailboxName = (address: string) => NAMES[providerOf(address)] || domainOf(address);

export const APP_PASSWORD_URL: Partial<Record<Provider, string>> = {
  gmail: 'https://myaccount.google.com/apppasswords',
  yandex: 'https://id.yandex.ru/security/app-passwords',
  mailru: 'https://account.mail.ru/user/2-step-auth/passwords/',
  icloud: 'https://account.apple.com/account/manage',
  yahoo: 'https://login.yahoo.com/account/security/app-passwords',
};

export function connected(address: string) {
  const now = new Date().toISOString();
  mailStore.set((s) => ({ ...s, status: 'connected', address, connectedAt: now, lastCheck: now }));
}
export const setMailStatus = (status: MailStatus) => mailStore.set((s) => ({ ...s, status }));
export const markChecked = () => mailStore.set((s) => ({ ...s, lastCheck: new Date().toISOString() }));

export async function disconnect() {
  const { address } = mailStore.get();
  helper.watch(null);
  mailStore.set((s) => ({ ...s, status: 'none' }));
  if (address) await helper.logout(address).catch(() => undefined);
}
