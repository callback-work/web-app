import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, screen, within, waitFor } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';

async function open(path: string, sample = true) {
  vi.resetModules();
  indexedDB = new IDBFactory();
  if (sample) {
    window.localStorage.setItem('callback:space', 'sample');
  }
  const { openData } = await import('@/app/data');
  await openData();
  const { renderApp } = await import('@/test/app');
  return renderApp(path);
}

type Handler = ((e: unknown) => void) | null;
class FakeRecognition {
  static last: FakeRecognition | null = null;
  lang = '';
  continuous = false;
  interimResults = false;
  onresult: Handler = null;
  listeners = new Map<string, (e?: unknown) => void>();
  get onend() {
    return this.listeners.get('end') ?? null;
  }
  get onerror() {
    return this.listeners.get('error') ?? null;
  }
  start = vi.fn<() => void>(() => {
    FakeRecognition.last = this;
  });
  stop = vi.fn<() => void>(() => this.onend?.());
  addEventListener(type: string, listener: (e?: unknown) => void) {
    this.listeners.set(type, listener);
  }
  say(text: string, isFinal: boolean) {
    const res = Object.assign([{ transcript: text }], { isFinal });
    this.onresult?.({ resultIndex: 0, results: [res] });
  }
}

const FACT = 'Настроил ежедневный отчёт по продажам в SQL, отдел перестал собирать его вручную';

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new Error('offline');
    }),
  );
});

describe('MemoryPage', () => {
  it('lists facts from the sample resume with skills they back', async () => {
    await open('/memory');
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Карьерная память' }),
    ).resolves.toBeInTheDocument();
    await expect(
      screen.findByText('Собирал еженедельные отчёты в Power BI для отдела закупок'),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText('3 факта о вашем опыте')).toBeInTheDocument();
    expect(screen.getAllByText(/^Резюме: Аналитик-стажёр, Ритейл Медиа · /).length).toBeGreaterThan(
      0,
    );
    const skills = screen.getByRole('region', { name: 'Чем подтверждены навыки' });
    expect(within(skills).getByText('Power BI')).toBeInTheDocument();
    expect(within(skills).getByText('Tableau')).toBeInTheDocument();
  });

  it('adds an own fact, filters by source and removes it', async () => {
    const { user } = await open('/memory');
    const field = await screen.findByLabelText('Что было');
    const save = screen.getByRole('button', { name: 'Сохранить факт' });
    expect(save).toBeDisabled();
    await user.type(field, 'Коротко');
    expect(save).toBeDisabled();
    await user.clear(field);
    await user.click(field);
    await user.paste(FACT);
    expect(screen.getByText('Подтверждает:')).toBeInTheDocument();
    await user.click(save);
    await expect(
      screen.findByText('Факт сохранён в карьерной памяти'),
    ).resolves.toBeInTheDocument();
    expect(field).toHaveValue('');
    await expect(screen.findByText(FACT)).resolves.toBeInTheDocument();
    expect(screen.getByText('4 факта о вашем опыте')).toBeInTheDocument();
    expect(screen.getByText(/^Вы рассказали/)).toBeInTheDocument();

    const filter = screen.getByRole('radiogroup', { name: 'Источник' });
    await user.click(within(filter).getByRole('radio', { name: /Свои/ }));
    await waitFor(() => expect(screen.queryByText('Писал запросы к базе')).not.toBeInTheDocument());
    expect(screen.getByText(FACT)).toBeInTheDocument();
    await user.click(within(filter).getByRole('radio', { name: /Собеседования/ }));
    await expect(screen.findByText('Разборов собеседований пока нет')).resolves.toBeInTheDocument();
    await user.click(within(filter).getByRole('radio', { name: /Свои/ }));

    await user.click(await screen.findByRole('button', { name: 'Удалить факт' }));
    await expect(screen.findByText('Факт удалён')).resolves.toBeInTheDocument();
    await expect(screen.findByText('Вы ещё ничего не добавили')).resolves.toBeInTheDocument();
    const { readStored } = await import('@/shared/lib/storage');
    expect(readStored<{ own: unknown[] }>('memory', { own: [] }).own).toStrictEqual([]);
  });

  it('explains that voice input is unavailable without speech recognition', async () => {
    await open('/memory');
    await expect(screen.findByText(/Этот браузер не распознаёт речь/)).resolves.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Рассказать голосом' })).not.toBeInTheDocument();
  });

  it('dictates a fact by voice and marks it as voiced', async () => {
    vi.stubGlobal('webkitSpeechRecognition', FakeRecognition);
    const { user } = await open('/memory');
    await user.click(await screen.findByRole('button', { name: 'Рассказать голосом' }));
    const rec = FakeRecognition.last!;
    expect(rec.lang).toBe('ru-RU');
    expect(screen.getByRole('button', { name: 'Остановить' })).toBeInTheDocument();
    act(() => rec.say('Настроил отчёт', false));
    expect(screen.getByText('Настроил отчёт')).toBeInTheDocument();
    act(() => rec.say(FACT, true));
    expect(screen.getByLabelText('Что было')).toHaveValue(FACT);
    await user.click(screen.getByRole('button', { name: 'Сохранить факт' }));
    expect(rec.stop).toHaveBeenCalledWith();
    await expect(screen.findByText(/Вы рассказали · голосом/)).resolves.toBeInTheDocument();
  });

  it('shows the microphone error', async () => {
    vi.stubGlobal('webkitSpeechRecognition', FakeRecognition);
    const { user } = await open('/memory');
    await user.click(await screen.findByRole('button', { name: 'Рассказать голосом' }));
    act(() => FakeRecognition.last!.onerror?.({ error: 'not-allowed' }));
    await expect(
      screen.findByText('Нет доступа к микрофону. Разрешите его в настройках сайта в браузере.'),
    ).resolves.toBeInTheDocument();
  });

  it('is gated behind Pro on the free plan', async () => {
    const { router } = await open('/today');
    const { setDemo } = await import('@/shared/lib/demo');
    setDemo({ plan: 'free' });
    await router.navigate({ to: '/memory' });
    await expect(screen.findByText('Это в Pro')).resolves.toBeInTheDocument();
    expect(screen.queryByLabelText('Что было')).not.toBeInTheDocument();
  });
});
