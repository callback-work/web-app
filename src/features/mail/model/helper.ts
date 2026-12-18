import { useQuery } from '@tanstack/react-query';
import { askExtension, postToExtension } from '@/features/extension/model/rpc';
import { presenceStore, useExtension } from '@/features/extension/model/presence';

export interface Cursor {
  validity: number;
  uid: number;
}
export interface Person {
  name?: string;
  address: string;
}
export interface Letter {
  id: string;
  date?: string;
  from: Person;
  to?: Person[];
  subject: string;
  text: string;
  html?: string;
}
export interface Page {
  letters: Letter[];
  cursor: Cursor;
  more: boolean;
  remaining: number;
}

export type MailErrorCode =
  | 'noExt'
  | 'noHelper'
  | 'helper'
  | 'timeout'
  | 'demo'
  | 'auth'
  | 'connect'
  | 'host'
  | 'outlook'
  | 'keyring'
  | 'noAccount'
  | 'mailbox'
  | 'server'
  | 'gone'
  | 'request'
  | 'tooBig'
  | 'internal';

const KNOWN: MailErrorCode[] = [
  'noExt',
  'noHelper',
  'helper',
  'timeout',
  'demo',
  'auth',
  'connect',
  'host',
  'outlook',
  'keyring',
  'noAccount',
  'mailbox',
  'server',
  'gone',
  'request',
  'tooBig',
  'internal',
];

export class MailError extends Error {
  readonly code: MailErrorCode;
  readonly detail?: string;
  constructor(code: string, detail?: string) {
    super(code);
    this.name = 'MailError';
    this.code = KNOWN.includes(code as MailErrorCode) ? (code as MailErrorCode) : 'internal';
    this.detail = detail;
  }
}

export const mailErrorCode = (e: unknown): MailErrorCode =>
  e instanceof MailError ? e.code : 'internal';
export const mailErrorDetail = (e: unknown): string | undefined =>
  e instanceof MailError ? e.detail : undefined;

type Reply = { error: string } | ({ ok: true } & Record<string, unknown>);

async function call<T>(m: Record<string, unknown>, timeout: number): Promise<T> {
  if (!presenceStore.get().features.includes('mail')) {
    throw new MailError('noExt');
  }
  let res: Reply;
  try {
    res = await askExtension<Reply>(m, timeout);
  } catch {
    throw new MailError('timeout');
  }
  if ('error' in res) {
    throw new MailError(
      String(res.error),
      'detail' in res && typeof res.detail === 'string' ? res.detail : undefined,
    );
  }
  return res as T;
}

const request = async <T>(req: Record<string, unknown>, timeout = 150_000) =>
  call<T>({ type: 'mail', req }, timeout);

export const helper = {
  ping: async () => request<{ version: string; accounts: string[] }>({ type: 'ping' }, 15_000),
  login: async (address: string, password: string, host?: string) =>
    request<{ address: string; host: string }>(
      { type: 'login', address, password, ...(host ? { host } : {}) },
      90_000,
    ),
  logout: async (address: string) => request<{ ok: true }>({ type: 'logout', address }, 15_000),
  fetch: async (address: string, after: Cursor | undefined, sinceDays: number) =>
    request<Page>({ type: 'fetch', address, ...(after ? { after } : {}), sinceDays }),
  get: async (address: string, id: string) => {
    const { letter } = await request<{ letter: Letter }>({ type: 'get', address, id });
    return letter;
  },
  check: async () => {
    const { letters } = await call<{ letters: number }>({ type: 'mailCheck' }, 300_000);
    return letters;
  },
  watch: (address: string | null, cursor?: Cursor) =>
    postToExtension({ type: 'mailWatch', watch: address && cursor ? { address, cursor } : null }),
};

export type HelperState = 'noExt' | 'checking' | 'missing' | 'broken' | 'ready';

export function useHelper(): { state: HelperState; version?: string } {
  const hasMail = useExtension().has('mail') && presenceStore.get().features.includes('mail');
  const ping = useQuery({
    queryKey: ['mail-helper'],
    queryFn: helper.ping,
    enabled: hasMail,
    retry: false,
    refetchInterval: (q) => (q.state.data ? false : 3000),
    refetchOnWindowFocus: true,
  });
  if (!hasMail) {
    return { state: 'noExt' };
  }
  if (ping.data) {
    return { state: 'ready', version: ping.data.version };
  }
  if (ping.error) {
    return { state: mailErrorCode(ping.error) === 'noHelper' ? 'missing' : 'broken' };
  }
  return { state: 'checking' };
}
