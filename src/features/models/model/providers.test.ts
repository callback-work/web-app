import { describe, it, expect, vi } from 'vitest';
import { complete, completeLocal, listModels, ProviderError } from './providers';
import type { Call } from './providers';

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'content-type': 'application/json' } });
const stream = (lines: string[]) =>
  new Response(
    new ReadableStream({
      start(c) {
        const enc = new TextEncoder();
        for (const l of lines) {
          c.enqueue(enc.encode(l));
        }
        c.close();
      },
    }),
    { status: 200 },
  );
const mockFetch = (...answers: Array<Response | Error | DOMException>) => {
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
const call = (p: Partial<Call> = {}): Call => ({
  model: 'm1',
  system: 'sys',
  prompt: 'hi',
  maxTokens: 100,
  ...p,
});
const body = (fn: ReturnType<typeof mockFetch>, n = 0) =>
  JSON.parse(fn.mock.calls[n][1]?.body as string);
const headers = (fn: ReturnType<typeof mockFetch>, n = 0) =>
  fn.mock.calls[n][1]?.headers as Record<string, string>;
const failOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (error) {
    return error as ProviderError;
  }
  throw new Error('no error');
};
const codeOf = async (p: Promise<unknown>) => {
  const e = await failOf(p);
  return e.code;
};

describe('listModels', () => {
  it('asks Anthropic with its headers and maps display names', async () => {
    const fn = mockFetch(
      json({ data: [{ id: 'claude-x', display_name: 'Claude X' }, { id: 'claude-y' }] }),
    );
    await expect(listModels('anthropic', 'sk-ant-test-0000')).resolves.toStrictEqual([
      { id: 'claude-x', name: 'Claude X' },
      { id: 'claude-y', name: 'claude-y' },
    ]);
    expect(fn.mock.calls[0][0]).toBe('https://api.anthropic.com/v1/models?limit=100');
    expect(headers(fn)).toMatchObject({
      'x-api-key': 'sk-ant-test-0000',
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    });
  });

  it('keeps only chat Gemini models from Google', async () => {
    const fn = mockFetch(
      json({
        models: [
          {
            name: 'models/gemini-2.5-flash',
            displayName: 'Gemini Flash',
            supportedGenerationMethods: ['generateContent'],
          },
          { name: 'models/gemini-embedding', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/gemini-old', supportedGenerationMethods: ['embedContent'] },
          { name: 'models/other', supportedGenerationMethods: ['generateContent'] },
        ],
      }),
    );
    await expect(listModels('google', 'AIza-test')).resolves.toStrictEqual([
      { id: 'gemini-2.5-flash', name: 'Gemini Flash' },
    ]);
    expect(fn.mock.calls[0][0]).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000',
    );
    expect(headers(fn)).toMatchObject({ 'x-goog-api-key': 'AIza-test' });
  });

  it('handles an empty Google list', async () => {
    mockFetch(json({}));
    await expect(listModels('google', 'AIza-test')).resolves.toStrictEqual([]);
  });

  it('filters and sorts OpenAI chat models', async () => {
    const fn = mockFetch(
      json({
        data: [
          { id: 'gpt-4o' },
          { id: 'gpt-5' },
          { id: 'gpt-4o-audio' },
          { id: 'whisper-1' },
          { id: 'o3' },
          { id: 'text-embedding-3' },
        ],
      }),
    );
    const models = await listModels('openai', 'sk-test-0000');
    expect(models.map((m) => m.id)).toStrictEqual(['o3', 'gpt-5', 'gpt-4o']);
    expect(fn.mock.calls[0][0]).toBe('https://api.openai.com/v1/models');
    expect(headers(fn)).toMatchObject({ Authorization: 'Bearer sk-test-0000' });
  });

  it('keeps only grok models from xAI', async () => {
    const fn = mockFetch(
      json({ data: [{ id: 'grok-4' }, { id: 'grok-2-image' }, { id: 'other' }] }),
    );
    await expect(listModels('xai', 'xai-test')).resolves.toStrictEqual([
      { id: 'grok-4', name: 'grok-4' },
    ]);
    expect(fn.mock.calls[0][0]).toBe('https://api.x.ai/v1/models');
  });
});

describe('http errors', () => {
  const cases: Array<[number, string, string]> = [
    [401, 'unauthorized', 'invalid'],
    [403, 'forbidden', 'invalid'],
    [402, 'pay', 'limit'],
    [429, 'slow down', 'limit'],
    [400, 'Your credit balance is too low', 'limit'],
    [400, 'API key not valid. Please pass a valid API key.', 'invalid'],
    [500, 'oops', 'server'],
    [503, 'busy', 'server'],
    [404, 'no such model', 'bad'],
  ];

  it.each(cases)('maps status %i (%s) to %s', async (status, text, code) => {
    mockFetch(new Response(text, { status }));
    const e = await failOf(listModels('openai', 'sk-test-0000'));
    expect(e).toBeInstanceOf(ProviderError);
    expect(e.code).toBe(code);
    expect(e.message).toBe(text);
  });

  it('maps a failed fetch to network', async () => {
    mockFetch(new TypeError('Failed to fetch'));
    await expect(codeOf(listModels('openai', 'k'))).resolves.toBe('network');
  });

  it('maps a timeout and an abort to timeout', async () => {
    mockFetch(
      new DOMException('took too long', 'TimeoutError'),
      new DOMException('stopped', 'AbortError'),
    );
    await expect(codeOf(listModels('openai', 'k'))).resolves.toBe('timeout');
    await expect(codeOf(listModels('openai', 'k'))).resolves.toBe('timeout');
  });
});

describe('complete', () => {
  it('returns the tool input from Anthropic when a schema is given', async () => {
    const fn = mockFetch(json({ content: [{ type: 'tool_use', input: { ok: true } }] }));
    const schema = { type: 'object' };
    await expect(complete('anthropic', 'sk-ant', call({ schema }))).resolves.toStrictEqual({
      ok: true,
    });
    expect(fn.mock.calls[0][0]).toBe('https://api.anthropic.com/v1/messages');
    expect(body(fn)).toMatchObject({
      model: 'm1',
      max_tokens: 100,
      system: 'sys',
      messages: [{ role: 'user', content: 'hi' }],
      tool_choice: { type: 'tool', name: 'answer' },
      tools: [{ input_schema: schema }],
    });
  });

  it('joins Anthropic text blocks without a schema', async () => {
    const fn = mockFetch(
      json({
        content: [
          { type: 'text', text: 'Hel' },
          { type: 'text', text: 'lo' },
        ],
      }),
    );
    await expect(complete('anthropic', 'k', call())).resolves.toBe('Hello');
    expect(body(fn).tools).toBeUndefined();
  });

  it('streams Anthropic deltas and reports progress', async () => {
    mockFetch(
      stream([
        'event: x\n',
        'data: {"type":"content_block_delta","delta":{"text":"Hi"}}\n',
        'data: {"type":"content_block_delta","delta":{"partial_json":" there"}}\n',
        'data: [DONE]\n',
      ]),
    );
    const seen: string[] = [];
    await expect(complete('anthropic', 'k', call({ onText: (s) => seen.push(s) }))).resolves.toBe(
      'Hi there',
    );
    expect(seen).toStrictEqual(['Hi', 'Hi there']);
  });

  it('fails the stream on an error event', async () => {
    mockFetch(stream(['data: {"type":"error","error":{"type":"overloaded_error"}}\n']));
    await expect(codeOf(complete('anthropic', 'k', call({ onText: () => {} })))).resolves.toBe(
      'server',
    );
    mockFetch(stream(['data: {"error":{"message":"bad request"}}\n']));
    await expect(codeOf(complete('anthropic', 'k', call({ onText: () => {} })))).resolves.toBe(
      'bad',
    );
  });

  it('calls Google generateContent with the schema in the system text', async () => {
    const fn = mockFetch(
      json({ candidates: [{ content: { parts: [{ text: '{"a":' }, { text: '1}' }] } }] }),
    );
    await expect(
      complete('google', 'AIza', call({ model: 'gemini-x', schema: { type: 'object' } })),
    ).resolves.toBe('{"a":1}');
    expect(fn.mock.calls[0][0]).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-x:generateContent',
    );
    const b = body(fn);
    expect(b.systemInstruction.parts[0].text).toContain('Ответь только JSON');
    expect(b.generationConfig).toStrictEqual({
      maxOutputTokens: 100,
      responseMimeType: 'application/json',
    });
  });

  it('returns an empty string when Google has no candidates', async () => {
    mockFetch(json({}));
    await expect(complete('google', 'AIza', call())).resolves.toBe('');
  });

  it('streams Google over SSE', async () => {
    const fn = mockFetch(
      stream([
        'data: {"candidates":[{"content":{"parts":[{"text":"a"}]}}]}\n\ndata: {"candidates":[{"content":{"parts":[{"text":"b"}]}}]}',
      ]),
    );
    await expect(complete('google', 'AIza', call({ model: 'g', onText: () => {} }))).resolves.toBe(
      'ab',
    );
    expect(fn.mock.calls[0][0]).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/g:streamGenerateContent?alt=sse',
    );
  });

  it('uses max_completion_tokens for OpenAI and max_tokens for xAI', async () => {
    const fn = mockFetch(
      json({ choices: [{ message: { content: 'yo' } }] }),
      json({ choices: [{ message: { content: null } }] }),
    );
    await expect(complete('openai', 'sk', call({ schema: { type: 'object' } }))).resolves.toBe(
      'yo',
    );
    await expect(complete('xai', 'xai', call())).resolves.toBe('');
    expect(fn.mock.calls[0][0]).toBe('https://api.openai.com/v1/chat/completions');
    expect(fn.mock.calls[1][0]).toBe('https://api.x.ai/v1/chat/completions');
    expect(body(fn, 0)).toMatchObject({
      max_completion_tokens: 100,
      response_format: { type: 'json_schema' },
    });
    expect(body(fn, 1)).toMatchObject({ max_tokens: 100 });
    expect(body(fn, 1).response_format).toBeUndefined();
  });

  it('streams OpenAI chunks', async () => {
    mockFetch(
      stream([
        'data: {"choices":[{"delta":{"content":"o"}}]}\n',
        'data: {"choices":[{"delta":{}}]}\n',
        'data: not json\n',
        'data: {"choices":[{"delta":{"content":"k"}}]}\n',
        'data: [DONE]\n',
      ]),
    );
    await expect(complete('openai', 'sk', call({ onText: () => {} }))).resolves.toBe('ok');
  });
});

describe('completeLocal', () => {
  it('posts to Ollama /api/chat without thinking', async () => {
    const fn = mockFetch(json({ message: { content: 'local answer' } }));
    await expect(
      completeLocal(
        'http://localhost:11434/',
        call({ model: 'llama3.1:8b', schema: { type: 'object' } }),
      ),
    ).resolves.toBe('local answer');
    expect(fn.mock.calls[0][0]).toBe('http://localhost:11434/api/chat');
    expect(body(fn)).toMatchObject({
      model: 'llama3.1:8b',
      stream: false,
      think: false,
      format: { type: 'object' },
      options: { num_predict: 100 },
    });
  });

  it('retries with thinking on when the model rejects the think flag', async () => {
    const fn = mockFetch(
      new Response('"llama" does not support think', { status: 400 }),
      json({ message: { content: 'ok' } }),
    );
    await expect(completeLocal('http://127.0.0.1:11434', call())).resolves.toBe('ok');
    expect(body(fn, 0).think).toBe(false);
    expect('think' in body(fn, 1)).toBe(false);
  });

  it('does not retry on other errors', async () => {
    const fn = mockFetch(new TypeError('Failed to fetch'));
    await expect(codeOf(completeLocal('http://localhost:11434', call()))).resolves.toBe('network');
    expect(fn).toHaveBeenCalledOnce();
  });

  it('streams newline-delimited JSON', async () => {
    mockFetch(
      stream(['{"message":{"content":"a"}}\n{"message":{"content":"b"}}\n', '{"done":true}']),
    );
    const seen: string[] = [];
    await expect(
      completeLocal('http://localhost:11434', call({ onText: (s) => seen.push(s) })),
    ).resolves.toBe('ab');
    expect(seen).toStrictEqual(['a', 'ab']);
  });
});
