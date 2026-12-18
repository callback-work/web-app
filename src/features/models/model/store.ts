import { createStore, useStore } from '@/shared/lib/store';
import { ApiError } from '@/shared/api/client';
import { dropSecret, hasSecret, readSecret, saveSecret } from './secrets';
import { listModels, ProviderError, type FailCode, type ModelInfo } from './providers';

export type Provider = 'anthropic' | 'openai' | 'google' | 'xai';
/** Callback has no server, so a model is either reached with the user's own key or runs on this computer. */
export type Mode = 'keys' | 'local';
export type TaskId = 'analyze' | 'adapt' | 'mail';

export const PROVIDER_NAME: Record<Provider, string> = { anthropic: 'Anthropic', openai: 'OpenAI', google: 'Google', xai: 'xAI' };
export const KEY_PREFIX: Record<Provider, string> = { anthropic: 'sk-ant-…', openai: 'sk-…', google: 'AIza…', xai: 'xai-…' };
export const KEY_HELP: Record<Provider, string> = {
  anthropic: 'https://console.anthropic.com/settings/keys', openai: 'https://platform.openai.com/api-keys',
  google: 'https://aistudio.google.com/apikey', xai: 'https://console.x.ai',
};

export interface ApiKey { id: string; provider: Provider; masked: string; status: 'ok' | 'limit' | 'invalid'; models: ModelInfo[]; lastUsed?: string }

export interface ModelsState {
  mode: Mode;
  keys: ApiKey[];
  /** Task → `key:<id>:<model>` or `local:<model>`. A task without one goes to the main model. */
  tasks: Partial<Record<TaskId, string>>;
  /** Order of fallback, ids: `key:<id>`, `local`. */
  fallback: string[];
  autoSwitch: boolean;
  local?: { url: string; model: string };
}

export const modelsStore = createStore<ModelsState>({ mode: 'keys', keys: [], tasks: {}, fallback: [], autoSwitch: false }, 'models');
export const useModels = <S,>(select: (s: ModelsState) => S) => useStore(modelsStore, select);
const set = (patch: Partial<ModelsState> | ((s: ModelsState) => Partial<ModelsState>)) =>
  modelsStore.set((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) }));

// Up to 0.7 there were Callback models, and a key was kept only as its mask: neither can be used now.
{
  const s = modelsStore.get() as ModelsState & { mode: string; keys: (Omit<ApiKey, 'models'> & { models: (ModelInfo | string)[] })[] };
  const old = (v: string) => v.startsWith('callback');
  if (s.mode !== 'keys' && s.mode !== 'local' || s.keys.some((k) => k.models.some((m) => typeof m === 'string') || !hasSecret(k.id)) || Object.values(s.tasks).some((v) => v && old(v)) || s.fallback.some(old)) {
    set({
      mode: s.mode === 'local' ? 'local' : 'keys',
      keys: s.keys.map((k) => ({ ...k, models: k.models.map((m) => (typeof m === 'string' ? { id: m, name: m } : m)), status: hasSecret(k.id) ? k.status : 'invalid' })),
      tasks: Object.fromEntries(Object.entries(s.tasks).filter(([, v]) => v && !old(v))),
      fallback: s.fallback.filter((f) => !old(f)),
    });
  }
}

export const setMode = (mode: Mode) => set({ mode });
export const setTask = (task: TaskId, value: string) => set((s) => ({ tasks: { ...s.tasks, [task]: value } }));
export const setAutoSwitch = (autoSwitch: boolean) => set({ autoSwitch });
export const moveUp = (id: string) => set((s) => {
  const f = [...s.fallback];
  const i = f.indexOf(id);
  if (i > 0) [f[i - 1], f[i]] = [f[i], f[i - 1]];
  return { fallback: f };
});

const mask = (k: string) => `${k.slice(0, k.indexOf('-', 3) > 0 ? k.indexOf('-', 3) + 1 : 3)}…${k.slice(-4)}`;

/** The provider's word on a key, as the UI shows it. */
export const statusOf = (code: FailCode): ApiKey['status'] | null => (code === 'invalid' ? 'invalid' : code === 'limit' ? 'limit' : null);
const toApi = (e: unknown) => {
  if (!(e instanceof ProviderError)) return new ApiError('server');
  return new ApiError(({ invalid: 'invalid', limit: 'limit', network: 'network', timeout: 'timeout', server: 'server', bad: 'server' } as const)[e.code]);
};

/** B-05: listing the key's models proves it, and costs nothing on the user's account. */
export async function checkKey(provider: Provider, key: string) {
  const k = key.trim();
  if (k.length < 8) throw new ApiError('invalid');
  try {
    const models = await listModels(provider, k, AbortSignal.timeout(15_000));
    return { masked: mask(k), models };
  } catch (e) {
    throw toApi(e);
  }
}

/** The model a task gets from a key unless the user chose: a fast one for reading, a stronger one for writing. */
export function defaultModel(k: ApiKey, task: TaskId): string {
  const ids = k.models.map((m) => m.id);
  const first = (re: RegExp) => ids.find((id) => re.test(id));
  const fast = first(/haiku|flash(?!.*lite)|mini|fast/i);
  const strong = first(/sonnet|pro|gpt-5(?!.*mini)|grok-4(?!.*fast)/i);
  return (task === 'adapt' ? strong ?? fast : fast ?? strong) ?? ids[0] ?? '';
}

export async function saveKey(provider: Provider, key: string, masked: string, models: ModelInfo[], status: ApiKey['status'], main: boolean, model?: string) {
  const id = `${provider}-${crypto.randomUUID().slice(0, 6)}`;
  await saveSecret(id, key.trim());
  const replaced = modelsStore.get().keys.filter((k) => k.provider === provider);
  replaced.forEach((k) => dropSecret(k.id));
  set((s) => {
    const ref = `key:${id}`;
    const rest = s.fallback.filter((f) => !replaced.some((k) => f === `key:${k.id}`));
    const fallback = main ? [ref, ...rest] : [...rest, ref];
    const tasks = Object.fromEntries(Object.entries(s.tasks).filter(([, v]) => !replaced.some((k) => v?.startsWith(`key:${k.id}:`))));
    return {
      keys: [...s.keys.filter((k) => k.provider !== provider), { id, provider, masked, status, models, lastUsed: new Date().toISOString() }],
      fallback,
      mode: main ? 'keys' : s.mode,
      // The model picked while adding the key is for adaptation; reading tasks take the fast one.
      tasks: main && model ? { ...tasks, adapt: `${ref}:${model}` } : tasks,
    };
  });
}

export function removeKey(id: string) {
  dropSecret(id);
  set((s) => {
    const ref = `key:${id}`;
    const tasks = Object.fromEntries(Object.entries(s.tasks).filter(([, v]) => !v?.startsWith(`${ref}:`)));
    return { keys: s.keys.filter((k) => k.id !== id), fallback: s.fallback.filter((f) => f !== ref), tasks };
  });
}

export function markKey(id: string, patch: Partial<Pick<ApiKey, 'status' | 'lastUsed' | 'models'>>) {
  set((s) => ({ keys: s.keys.map((k) => (k.id === id ? { ...k, ...patch } : k)) }));
}

/** «Проверить»: the same free request as when the key was added. The models list is refreshed too. */
export async function recheckKey(id: string) {
  const k = modelsStore.get().keys.find((x) => x.id === id);
  const secret = k && (await readSecret(id));
  if (!k || !secret) {
    if (k) markKey(id, { status: 'invalid' });
    throw new ApiError('invalid');
  }
  try {
    const models = await listModels(k.provider, secret, AbortSignal.timeout(15_000));
    markKey(id, { status: 'ok', models, lastUsed: new Date().toISOString() });
  } catch (e) {
    const status = e instanceof ProviderError ? statusOf(e.code) : null;
    if (status) markKey(id, { status });
    throw toApi(e);
  }
  return modelsStore.get().keys.find((x) => x.id === id);
}

/** B-06: a real request to Ollama. Works when Ollama runs and allows this origin. */
export async function findLocalModels(url: string): Promise<{ name: string; size: number }[]> {
  const res = await fetch(`${url.replace(/\/$/, '')}/api/tags`, { signal: AbortSignal.timeout(3000) });
  if (!res.ok) throw new Error('bad status');
  const data = (await res.json()) as { models?: { name: string; size: number }[] };
  return data.models ?? [];
}

export function connectLocal(url: string, model: string) {
  set((s) => ({ local: { url, model }, mode: 'local', fallback: [...s.fallback.filter((f) => f !== 'local'), 'local'] }));
}

export function disconnectLocal() {
  set((s) => ({ local: undefined, mode: 'keys', fallback: s.fallback.filter((f) => f !== 'local'), tasks: Object.fromEntries(Object.entries(s.tasks).filter(([, v]) => !v?.startsWith('local:'))) }));
}

/** Where each task goes now, if anywhere: the user's choice when it still works, else the main model. */
export function routeFor(task: TaskId, s = modelsStore.get()): string | null {
  const usable = (ref?: string) => {
    if (!ref) return false;
    if (ref.startsWith('local:')) return !!s.local;
    const k = s.keys.find((x) => ref.startsWith(`key:${x.id}`));
    return !!k && k.status !== 'invalid';
  };
  if (usable(s.tasks[task])) return s.tasks[task]!;
  const key = s.keys.find((k) => k.status !== 'invalid');
  const keyRef = key ? `key:${key.id}:${defaultModel(key, task)}` : null;
  const localRef = s.local ? `local:${s.local.model}` : null;
  return s.mode === 'local' ? localRef ?? keyRef : keyRef ?? localRef;
}

/** Is there any model to send a task to. Features that need one say so instead of failing. */
export const useModelReady = () => useModels((s) => routeFor('analyze', s) !== null);
