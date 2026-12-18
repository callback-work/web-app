import type { Provider } from './store';

/**
 * Requests to model providers, straight from the browser: all four answer cross-origin requests, Anthropic with an
 * explicit header for it. Ollama runs on the user's computer. No Callback server is in between.
 */
export interface ModelInfo { id: string; name: string }

export interface Call {
  model: string;
  system: string;
  prompt: string;
  /** JSON Schema of the answer. Without it the answer is plain text. */
  schema?: object;
  maxTokens: number;
  signal?: AbortSignal;
}

/** What went wrong, in terms the caller acts on: a bad key, a provider limit, or something worth retrying. */
export type FailCode = 'invalid' | 'limit' | 'network' | 'timeout' | 'server' | 'bad';
export class ProviderError extends Error {
  constructor(public code: FailCode, message: string = code) {
    super(message);
  }
}

const ANTHROPIC = 'https://api.anthropic.com/v1';
const OPENAI: Record<'openai' | 'xai', string> = { openai: 'https://api.openai.com/v1', xai: 'https://api.x.ai/v1' };
const GOOGLE = 'https://generativelanguage.googleapis.com/v1beta';

async function http<T>(url: string, init: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (e) {
    const name = (e as Error).name;
    throw new ProviderError(name === 'TimeoutError' || name === 'AbortError' ? 'timeout' : 'network', String(e));
  }
  if (res.ok) return (await res.json()) as T;
  const text = await res.text().catch(() => '');
  if (res.status === 401 || res.status === 403) throw new ProviderError('invalid', text);
  // Out of money looks different at each provider: 402, 429, or a 400 that says so.
  if (res.status === 402 || res.status === 429 || /credit|quota|billing|balance|exhausted/i.test(text)) throw new ProviderError('limit', text);
  if (res.status === 400 && /api[_ ]?key/i.test(text)) throw new ProviderError('invalid', text);
  if (res.status >= 500) throw new ProviderError('server', text);
  throw new ProviderError('bad', text);
}

const anthropicHeaders = (key: string) => ({
  'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true', 'content-type': 'application/json',
});
const bearer = (key: string) => ({ Authorization: `Bearer ${key}`, 'content-type': 'application/json' });
const googleHeaders = (key: string) => ({ 'x-goog-api-key': key, 'content-type': 'application/json' });

/** Checking a key is listing its models: it proves the key and costs nothing. */
export async function listModels(provider: Provider, key: string, signal?: AbortSignal): Promise<ModelInfo[]> {
  if (provider === 'anthropic') {
    const r = await http<{ data: { id: string; display_name?: string }[] }>(`${ANTHROPIC}/models?limit=100`, { headers: anthropicHeaders(key), signal });
    return r.data.map((m) => ({ id: m.id, name: m.display_name ?? m.id }));
  }
  if (provider === 'google') {
    const r = await http<{ models?: { name: string; displayName?: string; supportedGenerationMethods?: string[] }[] }>(`${GOOGLE}/models?pageSize=1000`, { headers: googleHeaders(key), signal });
    return (r.models ?? [])
      .filter((m) => m.supportedGenerationMethods?.includes('generateContent') && /gemini/i.test(m.name) && !/embedding|image|tts|live|audio/i.test(m.name))
      .map((m) => ({ id: m.name.replace(/^models\//, ''), name: m.displayName ?? m.name }));
  }
  const r = await http<{ data: { id: string }[] }>(`${OPENAI[provider]}/models`, { headers: bearer(key), signal });
  const chat = provider === 'openai' ? /^(gpt-|o\d|chatgpt)/ : /grok/;
  return r.data
    .filter((m) => chat.test(m.id) && !/audio|realtime|transcribe|tts|image|search|embedding|instruct|vision/i.test(m.id))
    .map((m) => ({ id: m.id, name: m.id }))
    .sort((a, b) => b.id.localeCompare(a.id));
}

/** The schema is also said in words: providers without strict JSON mode follow it from the prompt. */
const withSchema = (c: Call) => (c.schema ? `${c.system}\n\nОтветь только JSON по этой схеме, без пояснений:\n${JSON.stringify(c.schema)}` : c.system);

export async function complete(provider: Provider, key: string, c: Call): Promise<unknown> {
  if (provider === 'anthropic') {
    // A forced tool call is Anthropic's way to get an answer that matches a schema.
    const r = await http<{ content: ({ type: 'text'; text: string } | { type: 'tool_use'; input: unknown })[] }>(`${ANTHROPIC}/messages`, {
      method: 'POST', headers: anthropicHeaders(key), signal: c.signal,
      body: JSON.stringify({
        model: c.model, max_tokens: c.maxTokens, system: c.system, messages: [{ role: 'user', content: c.prompt }],
        ...(c.schema ? { tools: [{ name: 'answer', description: 'The answer', input_schema: c.schema }], tool_choice: { type: 'tool', name: 'answer' } } : {}),
      }),
    });
    const tool = r.content.find((b) => b.type === 'tool_use');
    if (tool) return tool.input;
    return r.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
  }
  if (provider === 'google') {
    const r = await http<{ candidates?: { content?: { parts?: { text?: string }[] } }[] }>(`${GOOGLE}/models/${c.model}:generateContent`, {
      method: 'POST', headers: googleHeaders(key), signal: c.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: withSchema(c) }] },
        contents: [{ role: 'user', parts: [{ text: c.prompt }] }],
        generationConfig: { maxOutputTokens: c.maxTokens, ...(c.schema ? { responseMimeType: 'application/json' } : {}) },
      }),
    });
    return r.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  }
  const r = await http<{ choices: { message: { content: string | null } }[] }>(`${OPENAI[provider]}/chat/completions`, {
    method: 'POST', headers: bearer(key), signal: c.signal,
    body: JSON.stringify({
      model: c.model,
      messages: [{ role: 'system', content: withSchema(c) }, { role: 'user', content: c.prompt }],
      ...(provider === 'openai' ? { max_completion_tokens: c.maxTokens } : { max_tokens: c.maxTokens }),
      ...(c.schema ? { response_format: { type: 'json_schema', json_schema: { name: 'answer', schema: c.schema } } } : {}),
    }),
  });
  return r.choices[0]?.message.content ?? '';
}

/** Ollama: the schema goes to `format`, and the model's own thinking is off, it only slows a small model down. */
export async function completeLocal(url: string, c: Call): Promise<unknown> {
  const body = (think: boolean) => JSON.stringify({
    model: c.model, stream: false, ...(think ? {} : { think: false }),
    messages: [{ role: 'system', content: withSchema(c) }, { role: 'user', content: c.prompt }],
    ...(c.schema ? { format: c.schema } : {}),
    options: { num_predict: c.maxTokens },
  });
  const send = (think: boolean) => http<{ message: { content: string } }>(`${url.replace(/\/$/, '')}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: body(think), signal: c.signal });
  try {
    return (await send(false)).message.content;
  } catch (e) {
    // A model without thinking may refuse the switch itself.
    if (e instanceof ProviderError && e.code === 'bad' && /think/i.test(e.message)) return (await send(true)).message.content;
    throw e;
  }
}
