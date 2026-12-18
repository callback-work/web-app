import { createStore, useStore } from '@/shared/lib/store';
import { readStored } from '@/shared/lib/storage';
import { helper } from './helper';
import type { Cursor } from './helper';

export type MailStatus = 'connected' | 'none' | 'expired';
export type History = 'none' | 'partial' | 'done';
export interface MailState {
  status: MailStatus;
  address: string;
  connectedAt?: string;
  lastCheck: string;
  history: History;
  historyCursor?: Cursor;
  historyAt?: string;
}
const stored = readStored<Partial<MailState>>('mail', {});
export const mailStore = createStore<MailState>(
  { status: 'none', address: '', lastCheck: '', history: 'none' },
  'mail',
);
if (
  stored.status &&
  stored.status !== 'none' &&
  !stored.history &&
  stored.connectedAt &&
  stored.lastCheck &&
  stored.lastCheck > stored.connectedAt
) {
  mailStore.set((s) => ({ ...s, history: 'done', historyAt: s.lastCheck }));
}
const before = readStored<{ mail?: MailStatus }>('demo', {}).mail;
if (before && !readStored<Partial<MailState>>('mail', {}).status) {
  mailStore.set((s) => ({ ...s, status: before }));
}
export const useMail = <S>(select: (s: MailState) => S) => useStore(mailStore, select);

export type Provider =
  | 'gmail'
  | 'yandex'
  | 'mailru'
  | 'icloud'
  | 'rambler'
  | 'yahoo'
  | 'outlook'
  | 'other';

const PROVIDERS: Array<[RegExp, Provider]> = [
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

const NAMES: Record<Provider, string> = {
  gmail: 'Gmail',
  yandex: 'Яндекс Почта',
  mailru: 'Mail.ru',
  icloud: 'iCloud',
  rambler: 'Рамблер',
  yahoo: 'Yahoo',
  outlook: 'Outlook',
  other: '',
};
export const mailboxName = (address: string) => NAMES[providerOf(address)] || domainOf(address);

export function connected(address: string) {
  const now = new Date().toISOString();
  mailStore.set((s) => {
    const same = s.status === 'expired' && s.address === address;
    return same
      ? { ...s, status: 'connected' }
      : {
          ...s,
          status: 'connected',
          address,
          connectedAt: now,
          lastCheck: now,
          history: 'none',
          historyCursor: undefined,
          historyAt: undefined,
        };
  });
}
export const setMailStatus = (status: MailStatus) => mailStore.set((s) => ({ ...s, status }));
export const markChecked = () =>
  mailStore.set((s) => ({ ...s, lastCheck: new Date().toISOString() }));

export async function disconnect() {
  const { address } = mailStore.get();
  helper.watch(null);
  mailStore.set((s) => ({
    ...s,
    status: 'none',
    history: 'none',
    historyCursor: undefined,
    historyAt: undefined,
  }));
  if (address) {
    await helper.logout(address).catch(() => {});
  }
}
