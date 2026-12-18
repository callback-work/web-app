import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ApiError } from '@/shared/api/client';
import {
  checkKey,
  connectLocal,
  defaultModel,
  disconnectLocal,
  findLocalModels,
  markKey,
  modelsStore,
  moveUp,
  recheckKey,
  removeKey,
  routeFor,
  saveKey,
  setAutoSwitch,
  setMode,
  setTask,
  statusOf,
} from './store';
import type { ApiKey, ModelsState } from './store';
import { hasSecret, readSecret, saveSecret } from './secrets';

const EMPTY: ModelsState = { mode: 'keys', keys: [], tasks: {}, fallback: [], autoSwitch: false };
const json = (body: unknown, status = 200) => Response.json(body, { status });
const key = (p: Partial<ApiKey> = {}): ApiKey => ({
  id: 'openai-1',
  provider: 'openai',
  masked: 'sk-…0000',
  status: 'ok',
  models: [
    { id: 'gpt-5-mini', name: 'gpt-5-mini' },
    { id: 'gpt-5', name: 'gpt-5' },
  ],
  ...p,
});
const codeOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (error) {
    return (error as ApiError).code;
  }
  return 'none';
};

beforeEach(() => modelsStore.set(EMPTY));

describe('checkKey', () => {
  it('rejects a too short key without a request', async () => {
    const fetch = vi.fn<() => Promise<Response>>();
    vi.stubGlobal('fetch', fetch);
    await expect(codeOf(checkKey('openai', ' short '))).resolves.toBe('invalid');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('lists models and masks the key', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ data: [{ id: 'gpt-5' }] })),
    );
    await expect(checkKey('openai', '  sk-test-0000  ')).resolves.toStrictEqual({
      masked: 'sk-test-…0000',
      models: [{ id: 'gpt-5', name: 'gpt-5' }],
    });
  });

  it('masks Anthropic keys up to the second dash', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ data: [] })),
    );
    const key = await checkKey('anthropic', 'sk-ant-api03-abcdef1234');
    expect(key.masked).toBe('sk-ant-…1234');
  });

  it.each([
    [401, 'invalid'],
    [429, 'limit'],
    [500, 'server'],
    [404, 'server'],
  ])('turns HTTP %i into ApiError %s', async (status, code) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('x', { status })),
    );
    await expect(codeOf(checkKey('openai', 'sk-test-0000'))).resolves.toBe(code);
  });

  it('turns a network failure into ApiError network', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('offline');
      }),
    );
    await expect(codeOf(checkKey('openai', 'sk-test-0000'))).resolves.toBe('network');
  });
});

describe('defaultModel', () => {
  it('picks a fast model for reading and a strong one for adaptation', () => {
    const k = key({
      models: [
        { id: 'claude-opus', name: '' },
        { id: 'claude-haiku-4', name: '' },
        { id: 'claude-sonnet-4', name: '' },
      ],
    });
    expect(defaultModel(k, 'analyze')).toBe('claude-haiku-4');
    expect(defaultModel(k, 'adapt')).toBe('claude-sonnet-4');
  });

  it('falls back to the first model or empty', () => {
    expect(defaultModel(key({ models: [{ id: 'x1', name: '' }] }), 'adapt')).toBe('x1');
    expect(defaultModel(key({ models: [] }), 'mail')).toBe('');
  });

  it('does not take flash-lite as fast', () => {
    expect(
      defaultModel(
        key({
          models: [
            { id: 'gemini-flash-lite', name: '' },
            { id: 'gemini-2.5-flash', name: '' },
          ],
        }),
        'analyze',
      ),
    ).toBe('gemini-2.5-flash');
  });
});

describe('saveKey and removeKey', () => {
  it('saves the secret and makes the key main', async () => {
    await saveKey('openai', ' sk-test-0000 ', {
      masked: 'sk-…0000',
      models: [{ id: 'gpt-5', name: 'GPT-5' }],
      status: 'ok',
      main: true,
      model: 'gpt-5',
    });
    const s = modelsStore.get();
    const k = s.keys[0];
    expect(k).toMatchObject({ provider: 'openai', masked: 'sk-…0000', status: 'ok' });
    expect(k.id).toMatch(/^openai-/);
    await expect(readSecret(k.id)).resolves.toBe('sk-test-0000');
    expect(s.fallback).toStrictEqual([`key:${k.id}`]);
    expect(s.tasks.adapt).toBe(`key:${k.id}:gpt-5`);
    expect(s.mode).toBe('keys');
  });

  it('replaces the old key of the same provider and its tasks', async () => {
    await saveKey('openai', 'sk-test-1111', {
      masked: 'a',
      models: [],
      status: 'ok',
      main: true,
      model: 'gpt-5',
    });
    const old = modelsStore.get().keys[0].id;
    setTask('analyze', `key:${old}:gpt-5`);
    await saveKey('openai', 'sk-test-2222', { masked: 'b', models: [], status: 'ok', main: false });
    const s = modelsStore.get();
    expect(s.keys).toHaveLength(1);
    expect(s.keys[0].id).not.toBe(old);
    expect(hasSecret(old)).toBe(false);
    expect(s.tasks).toStrictEqual({});
    expect(s.fallback).toStrictEqual([`key:${s.keys[0].id}`]);
  });

  it('adds a spare key to the end without switching mode', async () => {
    connectLocal('http://localhost:11434', 'llama3.1:8b');
    await saveKey('google', 'AIza-test-0000', {
      masked: 'AIza…0000',
      models: [],
      status: 'limit',
      main: false,
    });
    const s = modelsStore.get();
    expect(s.mode).toBe('local');
    expect(s.fallback).toStrictEqual(['local', `key:${s.keys[0].id}`]);
  });

  it('removes a key, its secret, fallback and tasks', async () => {
    await saveKey('xai', 'xai-test-0000', {
      masked: 'xai-…0000',
      models: [{ id: 'grok-4', name: 'grok-4' }],
      status: 'ok',
      main: true,
      model: 'grok-4',
    });
    const id = modelsStore.get().keys[0].id;
    removeKey(id);
    expect(modelsStore.get()).toMatchObject({ keys: [], fallback: [], tasks: {} });
    expect(hasSecret(id)).toBe(false);
  });
});

describe('recheckKey', () => {
  it('marks the key ok with fresh models', async () => {
    modelsStore.set({ ...EMPTY, keys: [key({ status: 'limit' })] });
    await saveSecret('openai-1', 'sk-test-0000');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ data: [{ id: 'gpt-5.1' }] })),
    );
    const k = await recheckKey('openai-1');
    expect(k).toMatchObject({ status: 'ok', models: [{ id: 'gpt-5.1', name: 'gpt-5.1' }] });
  });

  it('marks the key invalid when the secret is gone', async () => {
    modelsStore.set({ ...EMPTY, keys: [key({ id: 'lost' })] });
    await expect(codeOf(recheckKey('lost'))).resolves.toBe('invalid');
    expect(modelsStore.get().keys[0].status).toBe('invalid');
  });

  it('marks the key limited on 429', async () => {
    modelsStore.set({ ...EMPTY, keys: [key()] });
    await saveSecret('openai-1', 'sk-test-0000');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('quota', { status: 429 })),
    );
    await expect(codeOf(recheckKey('openai-1'))).resolves.toBe('limit');
    expect(modelsStore.get().keys[0].status).toBe('limit');
  });

  it('keeps the status on a server error', async () => {
    modelsStore.set({ ...EMPTY, keys: [key()] });
    await saveSecret('openai-1', 'sk-test-0000');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('down', { status: 502 })),
    );
    await expect(codeOf(recheckKey('openai-1'))).resolves.toBe('server');
    expect(modelsStore.get().keys[0].status).toBe('ok');
  });
});

describe('local model', () => {
  it('lists Ollama models from /api/tags', async () => {
    const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () =>
      json({ models: [{ name: 'llama3.1:8b', size: 4.9e9 }] }),
    );
    vi.stubGlobal('fetch', fetch);
    await expect(findLocalModels('http://localhost:11434/')).resolves.toStrictEqual([
      { name: 'llama3.1:8b', size: 4.9e9 },
    ]);
    expect(fetch.mock.calls[0]).toStrictEqual([
      'http://localhost:11434/api/tags',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    ]);
  });

  it('returns an empty list when Ollama has none and fails on a bad status', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(json({}))
        .mockResolvedValueOnce(new Response('', { status: 500 })),
    );
    await expect(findLocalModels('http://localhost:11434')).resolves.toStrictEqual([]);
    await expect(findLocalModels('http://localhost:11434')).rejects.toThrow('bad status');
  });

  it('connects and disconnects', () => {
    connectLocal('http://localhost:11434', 'qwen2.5:7b');
    connectLocal('http://localhost:11434', 'llama3.1:8b');
    setTask('mail', 'local:llama3.1:8b');
    expect(modelsStore.get()).toMatchObject({
      mode: 'local',
      local: { model: 'llama3.1:8b' },
      fallback: ['local'],
    });
    disconnectLocal();
    expect(modelsStore.get()).toMatchObject({
      mode: 'keys',
      local: undefined,
      fallback: [],
      tasks: {},
    });
  });
});

describe('routeFor', () => {
  it('is null without keys and local model', () => {
    expect(routeFor('analyze')).toBeNull();
  });

  it('uses the task choice when it is usable', () => {
    modelsStore.set({ ...EMPTY, keys: [key()], tasks: { analyze: 'key:openai-1:gpt-5' } });
    expect(routeFor('analyze')).toBe('key:openai-1:gpt-5');
    expect(routeFor('adapt')).toBe('key:openai-1:gpt-5');
    expect(routeFor('mail')).toBe('key:openai-1:gpt-5-mini');
  });

  it('skips invalid keys and a missing local model', () => {
    modelsStore.set({
      ...EMPTY,
      keys: [key({ status: 'invalid' })],
      tasks: { analyze: 'key:openai-1:gpt-5', mail: 'local:llama' },
    });
    expect(routeFor('analyze')).toBeNull();
    expect(routeFor('mail')).toBeNull();
  });

  it('prefers the local model in local mode and keys in keys mode', () => {
    modelsStore.set({
      ...EMPTY,
      keys: [key()],
      local: { url: 'http://localhost:11434', model: 'llama' },
    });
    expect(routeFor('analyze')).toBe('key:openai-1:gpt-5-mini');
    setMode('local');
    expect(routeFor('analyze')).toBe('local:llama');
  });
});

describe('small setters', () => {
  it('moves a fallback up and toggles auto switch', () => {
    modelsStore.set({ ...EMPTY, fallback: ['a', 'b', 'c'] });
    moveUp('c');
    moveUp('a');
    expect(modelsStore.get().fallback).toStrictEqual(['a', 'c', 'b']);
    setAutoSwitch(true);
    expect(modelsStore.get().autoSwitch).toBe(true);
  });

  it('marks a key and maps failure codes to statuses', () => {
    modelsStore.set({ ...EMPTY, keys: [key()] });
    markKey('openai-1', { status: 'limit' });
    expect(modelsStore.get().keys[0].status).toBe('limit');
    expect([
      statusOf('invalid'),
      statusOf('limit'),
      statusOf('server'),
      statusOf('timeout'),
    ]).toStrictEqual(['invalid', 'limit', null, null]);
  });
});

describe('migration of old saved state', () => {
  it('fixes string models, lost secrets, unknown mode and old callback refs on load', async () => {
    vi.resetModules();
    const storage = await import('@/shared/lib/storage');
    storage.fillStored(
      new Map<string, unknown>([
        [
          'models',
          {
            mode: 'callback',
            keys: [{ id: 'k1', provider: 'openai', masked: 'x', status: 'ok', models: ['gpt-5'] }],
            tasks: { analyze: 'callback:fast', adapt: 'key:k1:gpt-5' },
            fallback: ['callback', 'key:k1'],
            autoSwitch: false,
          },
        ],
      ]),
    );
    const { modelsStore: fresh } = await import('./store');
    expect(fresh.get()).toMatchObject({
      mode: 'keys',
      keys: [{ id: 'k1', models: [{ id: 'gpt-5', name: 'gpt-5' }], status: 'invalid' }],
      tasks: { adapt: 'key:k1:gpt-5' },
      fallback: ['key:k1'],
    });
  });
});
