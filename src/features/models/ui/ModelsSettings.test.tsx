import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '@/test/app';
import { modelsStore } from '../model/store';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function mockFetch(handler: (url: string) => Response | Promise<Response>) {
  const fn = vi.fn(async (input: RequestInfo | URL) => handler(String(input)));
  vi.stubGlobal('fetch', fn);
  return fn;
}

describe('ModelsSettings', () => {
  beforeEach(() =>
    modelsStore.set({ mode: 'keys', keys: [], tasks: {}, fallback: [], autoSwitch: false }),
  );

  it('says no model is connected', async () => {
    await renderApp('/settings/models');
    expect(await screen.findByText(/Модель не подключена/)).toBeInTheDocument();
    expect(screen.getByText(/Подойдёт ключ Anthropic, OpenAI, Google или xAI/)).toBeInTheDocument();
  });

  it('connects a local Ollama model', async () => {
    const fetch = mockFetch((url) =>
      url.endsWith('/api/tags')
        ? json({
            models: [
              { name: 'llama3.1:8b', size: 4.9e9 },
              { name: 'qwen2.5:7b', size: 4.7e9 },
            ],
          })
        : json({}, 404),
    );
    const { user } = await renderApp('/settings/models');
    await user.click(await screen.findByRole('radio', { name: /На этом компьютере/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Модель на этом компьютере' });
    expect(within(dialog).getByLabelText('Адрес Ollama')).toHaveValue('http://localhost:11434');
    await user.click(within(dialog).getByRole('button', { name: 'Найти модели' }));
    expect(
      await within(dialog).findByText('Ollama отвечает. Нашли моделей: 2.'),
    ).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith('http://localhost:11434/api/tags', expect.anything());
    await user.click(within(dialog).getByRole('radio', { name: /qwen2\.5:7b/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Использовать' }));
    expect(
      await screen.findByText('Модель qwen2.5:7b на этом компьютере подключена'),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(/Модель не подключена/)).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Отключить' })).toBeInTheDocument();
    expect(screen.getByText('Модель для каждой задачи')).toBeInTheDocument();
  });

  it('warns when Ollama does not answer', async () => {
    mockFetch(() => {
      throw new TypeError('Failed to fetch');
    });
    const { user } = await renderApp('/settings/models?local=true');
    const dialog = await screen.findByRole('dialog', { name: 'Модель на этом компьютере' });
    await user.click(within(dialog).getByRole('button', { name: 'Найти модели' }));
    expect(
      await within(dialog).findByText(/Ollama не отвечает по этому адресу/),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Повторить' })).toBeInTheDocument();
  });

  it('adds an OpenAI key after checking it', async () => {
    const fetch = mockFetch((url) =>
      url === 'https://api.openai.com/v1/models'
        ? json({ data: [{ id: 'gpt-5' }, { id: 'gpt-5-mini' }, { id: 'whisper-1' }] })
        : json({}, 404),
    );
    const { user } = await renderApp('/settings/models');
    await user.click(await screen.findByRole('button', { name: 'Добавить ключ' }));
    const dialog = await screen.findByRole('dialog', { name: 'Добавить ключ' });
    await user.click(within(dialog).getByRole('radio', { name: 'OpenAI' }));
    expect(within(dialog).getByRole('button', { name: 'Проверить ключ' })).toBeDisabled();
    await user.type(within(dialog).getByLabelText('Ключ'), 'sk-test-0000');
    await user.click(within(dialog).getByRole('button', { name: 'Проверить ключ' }));
    expect(
      await within(dialog).findByText('Ключ подошёл. По нему доступно моделей: 2.'),
    ).toBeInTheDocument();
    const init = (fetch.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer sk-test-0000');
    await user.click(within(dialog).getByRole('button', { name: 'Сохранить ключ' }));
    expect(await screen.findByText('Ключ OpenAI сохранён')).toBeInTheDocument();
    expect(await screen.findByText('sk-test-…0000')).toBeInTheDocument();
    expect(screen.getByText('Работает')).toBeInTheDocument();
    expect(screen.queryByText(/Модель не подключена/)).not.toBeInTheDocument();
  });

  it('shows a rejected key and does not save it', async () => {
    mockFetch(() => new Response('{"error":"invalid_api_key"}', { status: 401 }));
    const { user } = await renderApp('/settings/models?addKey=true');
    const dialog = await screen.findByRole('dialog', { name: 'Добавить ключ' });
    await user.type(within(dialog).getByLabelText('Ключ'), 'sk-test-0000');
    await user.click(within(dialog).getByRole('button', { name: 'Проверить ключ' }));
    expect(await within(dialog).findByText(/Anthropic ответил: неверный ключ/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Проверить снова' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Отмена' }));
    expect(screen.getByText(/Модель не подключена/)).toBeInTheDocument();
  });

  it('offers to save a key over its limit as a spare', async () => {
    mockFetch(() => new Response('quota exceeded', { status: 429 }));
    const { user } = await renderApp('/settings/models?addKey=true');
    const dialog = await screen.findByRole('dialog', { name: 'Добавить ключ' });
    await user.type(within(dialog).getByLabelText('Ключ'), 'sk-ant-test-0000');
    await user.click(within(dialog).getByRole('button', { name: 'Проверить ключ' }));
    expect(
      await within(dialog).findByText(/Ключ верный, но Anthropic не принимает запросы/),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Сохранить как запасной' }));
    expect(await screen.findByText('Лимит провайдера')).toBeInTheDocument();
    expect(
      screen.getByText(/Anthropic не принимает запросы: превышен лимит по ключу/),
    ).toBeInTheDocument();
  });

  it('removes a key after confirming', async () => {
    mockFetch(() => json({ data: [{ id: 'grok-4' }] }));
    const { user } = await renderApp('/settings/models?addKey=true');
    const dialog = await screen.findByRole('dialog', { name: 'Добавить ключ' });
    await user.click(within(dialog).getByRole('radio', { name: 'xAI' }));
    await user.type(within(dialog).getByLabelText('Ключ'), 'xai-test-0000');
    await user.click(within(dialog).getByRole('button', { name: 'Проверить ключ' }));
    await user.click(await within(dialog).findByRole('button', { name: 'Сохранить ключ' }));
    await user.click(await screen.findByRole('button', { name: 'Удалить ключ xAI' }));
    const confirm = await screen.findByRole('dialog', { name: 'Удалить ключ xAI?' });
    await user.click(within(confirm).getByRole('button', { name: 'Удалить ключ' }));
    expect(await screen.findByText('Ключ xAI удалён')).toBeInTheDocument();
    expect(await screen.findByText(/Модель не подключена/)).toBeInTheDocument();
  });
});
