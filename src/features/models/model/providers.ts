import type { Provider } from './store';

export interface ModelInfo {
  id: string;
  name: string;
}

export interface Call {
  model: string;
  system: string;
  prompt: string;
  schema?: object;
  maxTokens: number;
  signal?: AbortSignal;
  onText?: (soFar: string) => void;
}

export type FailCode = 'invalid' | 'limit' | 'network' | 'timeout' | 'server' | 'bad';
export class ProviderError extends Error {
  code: FailCode;
  constructor(code: FailCode, message: string = code) {
    super(message);
    this.name = 'ProviderError';
    this.code = code;
  }
}

const ANTHROPIC = 'https://api.anthropic.com/v1';
const OPENAI: Record<'openai' | 'xai', string> = {
  openai: 'https://api.openai.com/v1',
  xai: 'https://api.x.ai/v1',
};
const GOOGLE = 'https://generativelanguage.googleapis.com/v1beta';

async function http<T>(url: string, init: RequestInit): Promise<T> {
  const res = await send(url, init);
  return res.json() as Promise<T>;
}

async function send(url: string, init: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (error) {
    const name = (error as Error).name;
    throw new ProviderError(
      name === 'TimeoutError' || name === 'AbortError' ? 'timeout' : 'network',
      String(error),
    );
  }
  if (res.ok) {
    return res;
  }
  const text = await res.text().catch(() => '');
  if (res.status === 401 || res.status === 403) {
    throw new ProviderError('invalid', text);
  }
  if (
    res.status === 402 ||
    res.status === 429 ||
    /credit|quota|billing|balance|exhausted/i.test(text)
  ) {
    throw new ProviderError('limit', text);
  }
  if (res.status === 400 && /api[_ ]?key/i.test(text)) {
    throw new ProviderError('invalid', text);
  }
  if (res.status >= 500) {
    throw new ProviderError('server', text);
  }
  throw new ProviderError('bad', text);
}

const anthropicHeaders = (key: string) => ({
  'x-api-key': key,
  'anthropic-version': '2023-06-01',
  'anthropic-dangerous-direct-browser-access': 'true',
  'content-type': 'application/json',
});
const bearer = (key: string) => ({
  Authorization: `Bearer ${key}`,
  'content-type': 'application/json',
});
const googleHeaders = (key: string) => ({
  'x-goog-api-key': key,
  'content-type': 'application/json',
});

export async function listModels(
  provider: Provider,
  key: string,
  signal?: AbortSignal,
): Promise<ModelInfo[]> {
  if (provider === 'anthropic') {
    const r = await http<{ data: Array<{ id: string; display_name?: string }> }>(
      `${ANTHROPIC}/models?limit=100`,
      { headers: anthropicHeaders(key), signal },
    );
    return r.data.map((m) => ({ id: m.id, name: m.display_name ?? m.id }));
  }
  if (provider === 'google') {
    const r = await http<{
      models?: Array<{ name: string; displayName?: string; supportedGenerationMethods?: string[] }>;
    }>(`${GOOGLE}/models?pageSize=1000`, { headers: googleHeaders(key), signal });
    return (r.models ?? [])
      .filter(
        (m) =>
          m.supportedGenerationMethods?.includes('generateContent') &&
          /gemini/i.test(m.name) &&
          !/embedding|image|tts|live|audio/i.test(m.name),
      )
      .map((m) => ({ id: m.name.replace(/^models\//, ''), name: m.displayName ?? m.name }));
  }
  const r = await http<{ data: Array<{ id: string }> }>(`${OPENAI[provider]}/models`, {
    headers: bearer(key),
    signal,
  });
  const chat = provider === 'openai' ? /^(gpt-|o\d|chatgpt)/ : /grok/;
  return r.data
    .filter(
      (m) =>
        chat.test(m.id) &&
        !/audio|realtime|transcribe|tts|image|search|embedding|instruct|vision/i.test(m.id),
    )
    .map((m) => ({ id: m.id, name: m.id }))
    .toSorted((a, b) => b.id.localeCompare(a.id));
}

const withSchema = (c: Call) =>
  c.schema
    ? `${c.system}\n\nОтветь только JSON по этой схеме, без пояснений:\n${JSON.stringify(c.schema)}`
    : c.system;

async function* lines(res: Response): AsyncGenerator<string> {
  const { body } = res;
  if (!body) {
    throw new TypeError('Response body is null');
  }
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }
      buf += value;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (line) {
          yield line;
        }
      }
    }
    if (buf.trim()) {
      yield buf.trim();
    }
  } catch (error) {
    const name = (error as Error).name;
    throw new ProviderError(
      name === 'TimeoutError' || name === 'AbortError' ? 'timeout' : 'network',
      String(error),
    );
  }
}

interface StreamEvent {
  type?: string;
  error?: unknown;
  delta?: { partial_json?: string; text?: string };
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  choices?: Array<{ delta?: { content?: string | null } }>;
  message?: { content?: string };
}

async function collect(
  res: Response,
  piece: (event: StreamEvent) => string | undefined,
  onText: (soFar: string) => void,
  sse = true,
): Promise<string> {
  let text = '';
  for await (const line of lines(res)) {
    if (sse && !line.startsWith('data:')) {
      continue;
    }
    const data = sse ? line.slice(5).trim() : line;
    if (!data || data === '[DONE]') {
      continue;
    }
    let event: StreamEvent;
    try {
      event = JSON.parse(data) as StreamEvent;
    } catch {
      continue;
    }
    if (event?.type === 'error' || event?.error) {
      throw new ProviderError(
        /overloaded|rate/i.test(JSON.stringify(event)) ? 'server' : 'bad',
        JSON.stringify(event),
      );
    }
    const add = piece(event);
    if (add) {
      text += add;
      onText(text);
    }
  }
  return text;
}

export async function complete(provider: Provider, key: string, c: Call): Promise<unknown> {
  if (provider === 'anthropic') {
    const body = {
      model: c.model,
      max_tokens: c.maxTokens,
      system: c.system,
      messages: [{ role: 'user', content: c.prompt }],
      ...(c.schema
        ? {
            tools: [{ name: 'answer', description: 'The answer', input_schema: c.schema }],
            tool_choice: { type: 'tool', name: 'answer' },
          }
        : {}),
    };
    if (c.onText) {
      const res = await send(`${ANTHROPIC}/messages`, {
        method: 'POST',
        headers: anthropicHeaders(key),
        signal: c.signal,
        body: JSON.stringify({ ...body, stream: true }),
      });
      return collect(
        res,
        (e) =>
          e.type === 'content_block_delta' ? (e.delta?.partial_json ?? e.delta?.text) : undefined,
        c.onText,
      );
    }
    const r = await http<{
      content: Array<{ type: 'text'; text: string } | { type: 'tool_use'; input: unknown }>;
    }>(`${ANTHROPIC}/messages`, {
      method: 'POST',
      headers: anthropicHeaders(key),
      signal: c.signal,
      body: JSON.stringify(body),
    });
    const tool = r.content.find((b) => b.type === 'tool_use');
    if (tool) {
      return tool.input;
    }
    return r.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
  }
  if (provider === 'google') {
    const body = JSON.stringify({
      systemInstruction: { parts: [{ text: withSchema(c) }] },
      contents: [{ role: 'user', parts: [{ text: c.prompt }] }],
      generationConfig: {
        maxOutputTokens: c.maxTokens,
        ...(c.schema ? { responseMimeType: 'application/json' } : {}),
      },
    });
    if (c.onText) {
      const res = await send(`${GOOGLE}/models/${c.model}:streamGenerateContent?alt=sse`, {
        method: 'POST',
        headers: googleHeaders(key),
        signal: c.signal,
        body,
      });
      return collect(
        res,
        (e) => e.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join(''),
        c.onText,
      );
    }
    const r = await http<{
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    }>(`${GOOGLE}/models/${c.model}:generateContent`, {
      method: 'POST',
      headers: googleHeaders(key),
      signal: c.signal,
      body,
    });
    return r.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  }
  const body = {
    model: c.model,
    messages: [
      { role: 'system', content: withSchema(c) },
      { role: 'user', content: c.prompt },
    ],
    ...(provider === 'openai'
      ? { max_completion_tokens: c.maxTokens }
      : { max_tokens: c.maxTokens }),
    ...(c.schema
      ? {
          response_format: {
            type: 'json_schema',
            json_schema: { name: 'answer', schema: c.schema },
          },
        }
      : {}),
  };
  if (c.onText) {
    const res = await send(`${OPENAI[provider]}/chat/completions`, {
      method: 'POST',
      headers: bearer(key),
      signal: c.signal,
      body: JSON.stringify({ ...body, stream: true }),
    });
    return collect(res, (e) => e.choices?.[0]?.delta?.content ?? undefined, c.onText);
  }
  const r = await http<{ choices: Array<{ message: { content: string | null } }> }>(
    `${OPENAI[provider]}/chat/completions`,
    {
      method: 'POST',
      headers: bearer(key),
      signal: c.signal,
      body: JSON.stringify(body),
    },
  );
  return r.choices[0]?.message.content ?? '';
}

export async function completeLocal(url: string, c: Call): Promise<unknown> {
  const body = (think: boolean) =>
    JSON.stringify({
      model: c.model,
      stream: Boolean(c.onText),
      ...(think ? {} : { think: false }),
      messages: [
        { role: 'system', content: withSchema(c) },
        { role: 'user', content: c.prompt },
      ],
      ...(c.schema ? { format: c.schema } : {}),
      options: { num_predict: c.maxTokens },
    });
  const run = async (think: boolean) => {
    const init = {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: body(think),
      signal: c.signal,
    };
    const at = `${url.replace(/\/$/, '')}/api/chat`;
    if (c.onText) {
      return collect(await send(at, init), (e) => e.message?.content, c.onText, false);
    }
    const r = await http<{ message: { content: string } }>(at, init);
    return r.message.content;
  };
  try {
    return await run(false);
  } catch (error) {
    if (error instanceof ProviderError && error.code === 'bad' && /think/i.test(error.message)) {
      return run(true);
    }
    throw error;
  }
}
