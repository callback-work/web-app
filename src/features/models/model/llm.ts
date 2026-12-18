import { ApiError } from '@/shared/api/client';
import { anonymize, logSend, type OutKind } from '@/features/privacy/model/outbox';
import { modelsStore, markKey, PROVIDER_NAME, routeFor, statusOf, type TaskId } from './store';
import { readSecret } from './secrets';
import { complete, completeLocal, ProviderError } from './providers';

export interface Ask {
  task: TaskId;
  /** What the model is asked to be and do. Callback's own text: it is sent as is. */
  system: string;
  /** The user's text. Contacts and the user's name are cut out of it before it leaves the browser (F-37). */
  prompt: string;
  /** JSON Schema of the answer; without it the answer is text. */
  schema?: object;
  maxTokens?: number;
  /** The name to cut out, from the resume. */
  name?: string;
  /** How the request is written down in «Что ушло из браузера». */
  log: { kind: OutKind; vars?: Record<string, string | number> };
  /** «Другая модель»: `key:<id>[:<model>]` or `local`, instead of the task's model. */
  via?: string;
  signal?: AbortSignal;
  /** The answer so far, while it streams in: for showing progress. */
  onText?: (soFar: string) => void;
}

export interface Answer<T> { data: T; model: string; ref: string; local: boolean }

const TIMEOUT = 120_000;
const short = (s: string) => (s.length > 600 ? `${s.slice(0, 600)}…` : s);

/** A model may wrap JSON in a code fence or a sentence. The first object in the text is the answer. */
function parseJson(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw;
  const text = raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  try { return JSON.parse(text); } catch { /* look for the object inside */ }
  const from = text.indexOf('{');
  const to = text.lastIndexOf('}');
  if (from >= 0 && to > from) {
    try { return JSON.parse(text.slice(from, to + 1)); } catch { /* not JSON */ }
  }
  throw new ProviderError('bad', 'not json');
}

/** The models to try, in order: the task's model, then the spare ones if the user allowed switching without asking. */
function chain(a: Ask): string[] {
  const s = modelsStore.get();
  const first = a.via ?? routeFor(a.task, s);
  if (!first) return [];
  if (!s.autoSwitch || a.via) return [first];
  const spare = s.fallback.filter((f) => !first.startsWith(f)).map((f) => (f === 'local' ? (s.local ? `local:${s.local.model}` : '') : f));
  return [first, ...spare.filter(Boolean)];
}

async function once(ref: string, a: Ask, prompt: string, removed: ReturnType<typeof anonymize>['removed']): Promise<Answer<unknown>> {
  const s = modelsStore.get();
  const signal = a.signal ? AbortSignal.any([a.signal, AbortSignal.timeout(TIMEOUT)]) : AbortSignal.timeout(TIMEOUT);
  // Models don't know what day it is: «прошлым летом» or «свежая вакансия» need it.
  const today = new Date().toISOString().slice(0, 10);
  const call = { system: `${a.system}\n\nСегодня ${today}.`, prompt, schema: a.schema, maxTokens: a.maxTokens ?? 2048, signal, onText: a.onText };
  if (ref === 'local' || ref.startsWith('local:')) {
    if (!s.local) throw new ApiError('nomodel');
    // A local model: nothing leaves the computer, so nothing is written to the outbox.
    const raw = await completeLocal(s.local.url, { ...call, model: s.local.model });
    return { data: a.schema ? parseJson(raw) : raw, model: s.local.model, ref, local: true };
  }
  const [, id, ...rest] = ref.split(':');
  const key = s.keys.find((k) => k.id === id);
  const secret = key && (await readSecret(key.id));
  if (!key || !secret) {
    if (key) markKey(key.id, { status: 'invalid' });
    throw new ProviderError('invalid', 'no key');
  }
  const model = rest.join(':') || key.models[0]?.id || '';
  const name = key.models.find((m) => m.id === model)?.name ?? model;
  logSend({ kind: a.log.kind, to: { name: PROVIDER_NAME[key.provider], model: name, via: 'key' }, removed, sent: short(prompt), vars: a.log.vars });
  try {
    const raw = await complete(key.provider, secret, { ...call, model });
    const data = a.schema ? parseJson(raw) : raw;
    // Written at most once an hour: «Последний запрос» needs no more than that.
    if (key.status !== 'ok' || !key.lastUsed || Date.now() - new Date(key.lastUsed).getTime() > 3_600_000) markKey(key.id, { status: 'ok', lastUsed: new Date().toISOString() });
    return { data, model: name, ref, local: false };
  } catch (e) {
    const status = e instanceof ProviderError ? statusOf(e.code) : null;
    if (status) markKey(key.id, { status });
    throw e;
  }
}

const API_CODE = { invalid: 'denied', limit: 'limit', network: 'network', timeout: 'timeout', server: 'server', bad: 'invalid' } as const;

/**
 * Every request to a model goes through here: the route for the task, cutting out contacts and the name,
 * the outbox record, the spare models, and the key's status. Throws ApiError('nomodel') when no model is connected.
 */
export async function ask<T = string>(a: Ask): Promise<Answer<T>> {
  const refs = chain(a);
  if (!refs.length) throw new ApiError('nomodel');
  const { text: prompt, removed } = anonymize(a.prompt, a.name);
  let last: unknown;
  for (const ref of refs) {
    try {
      return (await once(ref, a, prompt, removed)) as Answer<T>;
    } catch (e) {
      last = e;
      // Stopped by the user: no spare model is asked.
      if (a.signal?.aborted) break;
    }
  }
  if (last instanceof ApiError) throw last;
  if (last instanceof ProviderError) throw new ApiError(API_CODE[last.code], last.message);
  throw new ApiError('server', String(last));
}
