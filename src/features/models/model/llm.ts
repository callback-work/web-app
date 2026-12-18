import { ApiError } from '@/shared/api/client';
import { anonymize, logSend } from '@/features/privacy/model/outbox';
import type { OutKind } from '@/features/privacy/model/outbox';
import { modelsStore, markKey, PROVIDER_NAME, routeFor, statusOf } from './store';
import type { TaskId } from './store';
import { readSecret } from './secrets';
import { complete, completeLocal, ProviderError } from './providers';

export interface Ask {
  task: TaskId;
  system: string;
  prompt: string;
  schema?: object;
  maxTokens?: number;
  name?: string;
  log: { kind: OutKind; vars?: Record<string, string | number> };
  via?: string;
  signal?: AbortSignal;
  onText?: (soFar: string) => void;
}

export interface Answer<T> {
  data: T;
  model: string;
  ref: string;
  local: boolean;
}

const TIMEOUT = 120_000;
const short = (s: string) => (s.length > 600 ? `${s.slice(0, 600)}…` : s);

function parseJson(raw: unknown): unknown {
  if (typeof raw !== 'string') {
    return raw;
  }
  const text = raw.trim().replaceAll(/^```(?:json)?\s*|\s*```$/g, '');
  try {
    return JSON.parse(text);
  } catch {}
  const from = text.indexOf('{');
  const to = text.lastIndexOf('}');
  if (from !== -1 && to > from) {
    try {
      return JSON.parse(text.slice(from, to + 1));
    } catch {}
  }
  throw new ProviderError('bad', 'not json');
}

function chain(a: Ask): string[] {
  const s = modelsStore.get();
  const first = a.via ?? routeFor(a.task, s);
  if (!first) {
    return [];
  }
  if (!s.autoSwitch || a.via) {
    return [first];
  }
  const spare = s.fallback
    .filter((f) => !first.startsWith(f))
    .map((f) => (f === 'local' ? (s.local ? `local:${s.local.model}` : '') : f));
  return [first, ...spare.filter(Boolean)];
}

async function once(
  ref: string,
  a: Ask,
  prompt: string,
  removed: ReturnType<typeof anonymize>['removed'],
): Promise<Answer<unknown>> {
  const s = modelsStore.get();
  const signal = a.signal
    ? AbortSignal.any([a.signal, AbortSignal.timeout(TIMEOUT)])
    : AbortSignal.timeout(TIMEOUT);
  const today = new Date().toISOString().slice(0, 10);
  const call = {
    system: `${a.system}\n\nСегодня ${today}.`,
    prompt,
    schema: a.schema,
    maxTokens: a.maxTokens ?? 2048,
    signal,
    onText: a.onText,
  };
  if (ref === 'local' || ref.startsWith('local:')) {
    if (!s.local) {
      throw new ApiError('nomodel');
    }
    const raw = await completeLocal(s.local.url, { ...call, model: s.local.model });
    return { data: a.schema ? parseJson(raw) : raw, model: s.local.model, ref, local: true };
  }
  const [, id, ...rest] = ref.split(':');
  const key = s.keys.find((k) => k.id === id);
  const secret = key && (await readSecret(key.id));
  if (!key || !secret) {
    if (key) {
      markKey(key.id, { status: 'invalid' });
    }
    throw new ProviderError('invalid', 'no key');
  }
  const model = rest.join(':') || key.models[0]?.id || '';
  const name = key.models.find((m) => m.id === model)?.name ?? model;
  logSend({
    kind: a.log.kind,
    to: { name: PROVIDER_NAME[key.provider], model: name, via: 'key' },
    removed,
    sent: short(prompt),
    vars: a.log.vars,
  });
  try {
    const raw = await complete(key.provider, secret, { ...call, model });
    const data = a.schema ? parseJson(raw) : raw;
    if (
      key.status !== 'ok' ||
      !key.lastUsed ||
      Date.now() - new Date(key.lastUsed).getTime() > 3_600_000
    ) {
      markKey(key.id, { status: 'ok', lastUsed: new Date().toISOString() });
    }
    return { data, model: name, ref, local: false };
  } catch (error) {
    const status = error instanceof ProviderError ? statusOf(error.code) : null;
    if (status) {
      markKey(key.id, { status });
    }
    throw error;
  }
}

const API_CODE = {
  invalid: 'denied',
  limit: 'limit',
  network: 'network',
  timeout: 'timeout',
  server: 'server',
  bad: 'invalid',
} as const;

export async function ask<T = string>(a: Ask): Promise<Answer<T>> {
  const refs = chain(a);
  if (refs.length === 0) {
    throw new ApiError('nomodel');
  }
  const { text: prompt, removed } = anonymize(a.prompt, a.name);
  let last: unknown;
  for (const ref of refs) {
    try {
      return (await once(ref, a, prompt, removed)) as Answer<T>;
    } catch (error) {
      last = error;
      if (a.signal?.aborted) {
        break;
      }
    }
  }
  if (last instanceof ApiError) {
    throw last;
  }
  if (last instanceof ProviderError) {
    throw new ApiError(API_CODE[last.code], last.message);
  }
  throw new ApiError('server', String(last));
}
