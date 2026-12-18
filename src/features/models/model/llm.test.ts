import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ApiError } from '@/shared/api/client';
import { outbox } from '@/features/privacy/model/outbox';
import { ask } from './llm';
import type { Ask } from './llm';
import { modelsStore } from './store';
import type { ApiKey, ModelsState } from './store';
import { saveSecret } from './secrets';

const EMPTY: ModelsState = { mode: 'keys', keys: [], tasks: {}, fallback: [], autoSwitch: false };
const LOCAL = { url: 'http://localhost:11434', model: 'llama3.1:8b' };
const KEY: ApiKey = {
  id: 'openai-1',
  provider: 'openai',
  masked: 'sk-…0000',
  status: 'ok',
  models: [{ id: 'gpt-5-mini', name: 'GPT-5 mini' }],
};
const json = (body: unknown, status = 200) => Response.json(body, { status });
const ollama = (content: string) => json({ message: { content } });
const openai = (content: string) => json({ choices: [{ message: { content } }] });
const base = (p: Partial<Ask> = {}): Ask => ({
  task: 'analyze',
  system: 'Будь кратким',
  prompt: 'Текст',
  log: { kind: 'analyze' },
  ...p,
});
const fetchWith = (...answers: Array<Response | Error | DOMException>) => {
  const fn = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
  for (const a of answers) {
    fn.mockImplementationOnce(async () => {
      if (!(a instanceof Response)) {
        throw a;
      }
      return a;
    });
  }
  vi.stubGlobal('fetch', fn);
  return fn;
};
const sent = (fn: ReturnType<typeof fetchWith>, n = 0) =>
  JSON.parse(fn.mock.calls[n][1]?.body as string);
const fail = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (error) {
    return error as ApiError;
  }
  throw new Error('no error');
};
const codeOf = async (p: Promise<unknown>) => {
  const e = await fail(p);
  return e.code;
};

beforeEach(() => {
  modelsStore.set(EMPTY);
  outbox.set({ list: [] });
});

describe('ask without a model', () => {
  it('throws nomodel', async () => {
    const fn = fetchWith();
    const e = await fail(ask(base()));
    expect(e).toBeInstanceOf(ApiError);
    expect(e.code).toBe('nomodel');
    expect(fn).not.toHaveBeenCalled();
  });

  it('throws nomodel when asked for the local model that is not connected', async () => {
    modelsStore.set({ ...EMPTY, keys: [KEY] });
    await expect(codeOf(ask(base({ via: 'local' })))).resolves.toBe('nomodel');
  });
});

describe('ask the local model', () => {
  beforeEach(() => modelsStore.set({ ...EMPTY, mode: 'local', local: LOCAL, fallback: ['local'] }));

  it('returns raw text without a schema and adds today to the system prompt', async () => {
    const fn = fetchWith(ollama('Привет'));
    await expect(ask(base())).resolves.toStrictEqual({
      data: 'Привет',
      model: 'llama3.1:8b',
      ref: 'local:llama3.1:8b',
      local: true,
    });
    expect(fn.mock.calls[0][0]).toBe('http://localhost:11434/api/chat');
    expect(sent(fn).messages[0].content).toMatch(/^Будь кратким\n\nСегодня \d{4}-\d{2}-\d{2}\./);
    expect(sent(fn).options.num_predict).toBe(2048);
  });

  it('parses a JSON reply', async () => {
    fetchWith(ollama('{"score": 80}'));
    const a = await ask(base({ schema: { type: 'object' }, maxTokens: 50 }));
    expect(a.data).toStrictEqual({ score: 80 });
  });

  it('parses JSON inside a code fence', async () => {
    fetchWith(ollama('```json\n{"a": [1, 2]}\n```'));
    const a = await ask(base({ schema: {} }));
    expect(a.data).toStrictEqual({ a: [1, 2] });
  });

  it('parses JSON wrapped in prose', async () => {
    fetchWith(ollama('Вот ответ: {"ok": true} — готово'));
    const a = await ask(base({ schema: {} }));
    expect(a.data).toStrictEqual({ ok: true });
  });

  it.each([
    ['malformed', '{"a": '],
    ['empty', ''],
    ['prose only', 'не знаю'],
  ])('throws invalid on a %s reply', async (_, reply) => {
    fetchWith(ollama(reply));
    const e = await fail(ask(base({ schema: {} })));
    expect(e).toBeInstanceOf(ApiError);
    expect(e.code).toBe('invalid');
  });

  it('turns a missing Ollama into network', async () => {
    fetchWith(new TypeError('Failed to fetch'));
    await expect(codeOf(ask(base()))).resolves.toBe('network');
  });

  it('turns a timeout into timeout', async () => {
    fetchWith(new DOMException('slow', 'TimeoutError'));
    await expect(codeOf(ask(base()))).resolves.toBe('timeout');
  });

  it('does not log local requests to the outbox', async () => {
    fetchWith(ollama('ok'));
    await ask(base());
    expect(outbox.get().list).toHaveLength(0);
  });
});

describe('ask through a key', () => {
  beforeEach(async () => {
    modelsStore.set({ ...EMPTY, keys: [{ ...KEY }], fallback: ['key:openai-1'] });
    await saveSecret('openai-1', 'sk-test-0000');
  });

  it('sends the anonymized prompt with the key and logs it', async () => {
    const fn = fetchWith(openai('{"title":"Аналитик"}'));
    const a = await ask(
      base({
        prompt: 'Иван Петров, ivan@mail.ru, +7 999 123-45-67, github.com/ivan',
        name: 'Иван Петров',
        schema: {},
        log: { kind: 'resume', vars: { company: 'Альфа' } },
      }),
    );
    expect(a).toStrictEqual({
      data: { title: 'Аналитик' },
      model: 'GPT-5 mini',
      ref: 'key:openai-1:gpt-5-mini',
      local: false,
    });
    expect(fn.mock.calls[0][0]).toBe('https://api.openai.com/v1/chat/completions');
    expect(
      (fn.mock.calls[0][1]?.headers as Record<string, string> | undefined)?.Authorization,
    ).toBe('Bearer sk-test-0000');
    const prompt = sent(fn).messages[1].content;
    expect(prompt).toBe('[имя], [почта], [телефон], [ссылка]');
    expect(outbox.get().list[0]).toMatchObject({
      kind: 'resume',
      to: { name: 'OpenAI', model: 'GPT-5 mini', via: 'key' },
      sent: prompt,
      vars: { company: 'Альфа' },
    });
    expect(outbox.get().list[0].removed.toSorted()).toStrictEqual([
      'email',
      'links',
      'name',
      'phone',
    ]);
    expect(modelsStore.get().keys[0].lastUsed?.length).toBeGreaterThan(0);
  });

  it('uses the model named in the route', async () => {
    modelsStore.set({ ...modelsStore.get(), tasks: { adapt: 'key:openai-1:gpt-5' } });
    const fn = fetchWith(openai('ok'));
    const a = await ask(base({ task: 'adapt' }));
    expect(sent(fn).model).toBe('gpt-5');
    expect(a.model).toBe('gpt-5');
  });

  it('throws denied and marks the key invalid when the secret is missing', async () => {
    modelsStore.set({ ...EMPTY, keys: [{ ...KEY, id: 'lost' }] });
    const fn = fetchWith();
    await expect(codeOf(ask(base()))).resolves.toBe('denied');
    expect(modelsStore.get().keys[0].status).toBe('invalid');
    expect(fn).not.toHaveBeenCalled();
  });

  it.each([
    [401, 'denied', 'invalid'],
    [429, 'limit', 'limit'],
    [500, 'server', 'ok'],
    [400, 'invalid', 'ok'],
  ] as const)('maps HTTP %i to ApiError %s and key status %s', async (status, code, keyStatus) => {
    fetchWith(new Response('nope', { status }));
    const e = await fail(ask(base()));
    expect(e).toBeInstanceOf(ApiError);
    expect(e.code).toBe(code);
    expect(modelsStore.get().keys[0].status).toBe(keyStatus);
  });

  it('maps a timeout and a network failure', async () => {
    fetchWith(new DOMException('slow', 'TimeoutError'), new TypeError('offline'));
    await expect(codeOf(ask(base()))).resolves.toBe('timeout');
    await expect(codeOf(ask(base()))).resolves.toBe('network');
  });
});

describe('fallback chain', () => {
  beforeEach(async () => {
    modelsStore.set({
      ...EMPTY,
      keys: [{ ...KEY }],
      local: LOCAL,
      fallback: ['key:openai-1', 'local'],
      autoSwitch: true,
    });
    await saveSecret('openai-1', 'sk-test-0000');
  });

  it('switches to the spare model when the main one fails', async () => {
    const fn = fetchWith(new Response('down', { status: 503 }), ollama('из запасной'));
    const a = await ask(base());
    expect(a).toMatchObject({ data: 'из запасной', local: true });
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('throws the last error when every model fails', async () => {
    fetchWith(new Response('down', { status: 503 }), new TypeError('offline'));
    await expect(codeOf(ask(base()))).resolves.toBe('network');
  });

  it('does not switch without auto switch', async () => {
    modelsStore.set({ ...modelsStore.get(), autoSwitch: false });
    const fn = fetchWith(new Response('down', { status: 503 }), ollama('x'));
    await expect(codeOf(ask(base()))).resolves.toBe('server');
    expect(fn).toHaveBeenCalledOnce();
  });

  it('does not switch when a model is picked explicitly', async () => {
    const fn = fetchWith(new Response('down', { status: 503 }), ollama('x'));
    await expect(codeOf(ask(base({ via: 'key:openai-1' })))).resolves.toBe('server');
    expect(fn).toHaveBeenCalledOnce();
  });

  it('stops after an abort', async () => {
    const stop = new AbortController();
    stop.abort();
    const fn = fetchWith(new DOMException('stopped', 'AbortError'), ollama('x'));
    await expect(codeOf(ask(base({ signal: stop.signal })))).resolves.toBe('timeout');
    expect(fn).toHaveBeenCalledOnce();
  });
});
