import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import type { Application, Resume, Vacancy } from '@/shared/model/types';
import { db } from '@/shared/api/db';
import type { Letter } from '@/features/mail/model/helper';
import type { toast as uiToast } from '@/shared/ui';
import type { takeLetters as takeMailLetters } from '@/features/mail/model/incoming';

const toast = vi.fn<typeof uiToast>();
vi.mock(import('@/shared/ui'), async (orig) => ({
  ...(await orig()),
  toast: (...a: Parameters<typeof toast>) => toast(...a),
}));
const takeLetters = vi.fn<typeof takeMailLetters>();
vi.mock(import('@/features/mail/model/incoming'), () => ({
  takeLetters: async (a: string, l: Letter[]) => takeLetters(a, l),
}));

await import('@/app/i18n');
const { startBridge } = await import('./bridge');
const { presenceStore } = await import('./presence');
const { askExtension } = await import('./rpc');
const { incomingResume } = await import('@/features/resumes/model/incoming');

const resume = {
  id: 'r1',
  main: true,
  title: 'Аналитик данных',
  name: 'Анна',
  role: 'Аналитик',
  summary: '',
  skills: ['SQL'],
  experience: [],
  education: '',
} as unknown as Resume;
const app = (id: string, p: Partial<Application> = {}): Application => ({
  id,
  company: 'Альфа Лаб',
  title: 'Аналитик',
  city: '',
  source: 'site',
  status: 'invited',
  archived: false,
  history: [],
  ...p,
});
const vacancy = (id: string, url: string) =>
  ({ id, url, title: 'Аналитик', score: 80, text: 't' }) as unknown as Vacancy;

type Posted = Record<string, unknown>;
let posted: Posted[];
const client = new QueryClient();
const fromExt = (
  data: Posted,
  source: MessageEventSource | null = window,
  origin = location.origin,
) =>
  window.dispatchEvent(
    new MessageEvent('message', { data: { from: 'callback-ext', ...data }, source, origin }),
  );
const states = () => posted.filter((m) => m.type === 'state');
const last = (type: string) => posted.findLast((m) => m.type === type);

let started: boolean | undefined;
let boot: Posted | undefined;
beforeEach(() => {
  window.localStorage.removeItem('callback:space');
  db.applications = [
    app('a1', { next: { kind: 'choose_time' } }),
    app('a2', { status: 'sent' }),
    app('a3', { archived: true, next: { kind: 'offer' } }),
  ];
  db.resumes = [resume];
  db.vacancies = [vacancy('v1', 'https://hh.ru/vacancy/1'), vacancy('v2', '')];
  presenceStore.set({ seen: false, features: [] });
  takeLetters.mockReset();
  toast.mockReset();
  posted = [];
  vi.spyOn(window, 'postMessage').mockImplementation((m: unknown) => {
    posted.push(m as Posted);
  });
  if (!started) {
    startBridge(client);
    started = true;
    boot = states()[0];
  }
});

describe('sendState', () => {
  it('asks the extension for its state on start', () => {
    expect(boot).toMatchObject({ type: 'state', ask: true, space: 'own', tasks: 1 });
  });

  it('sends the own space state with tasks, resume and saved vacancies on hello', () => {
    fromExt({ type: 'hello', v: 1, version: '2.1.0', features: ['vacancy', 'mail'] });
    expect(presenceStore.get()).toStrictEqual({
      seen: true,
      version: '2.1.0',
      features: ['vacancy', 'mail'],
    });
    const s = states().at(-1)!;
    expect(s).toMatchObject({
      from: 'callback-app',
      type: 'state',
      v: 1,
      space: 'own',
      tasks: 1,
      reminders: [],
    });
    expect(s).not.toHaveProperty('ask');
    expect(s.resume).toMatchObject({ title: 'Аналитик данных' });
    expect((s.resume as { text: string }).text).toContain('Навыки: SQL');
    expect(s.saved).toStrictEqual([{ url: 'https://hh.ru/vacancy/1', id: 'v1', score: 80 }]);
  });

  it('sends no tasks, resume or vacancies in the sample space', () => {
    window.localStorage.setItem('callback:space', 'sample');
    fromExt({ type: 'hello', v: 1 });
    expect(states().at(-1)).toMatchObject({ space: 'sample', tasks: 0, resume: null, saved: [] });
  });

  it('adds the application status of a saved vacancy', () => {
    db.applications.push(app('a4', { vacancyId: 'v1', status: 'viewed' }));
    fromExt({ type: 'hello', v: 1 });
    expect((states().at(-1)!.saved as Posted[])[0]).toMatchObject({ id: 'v1', status: 'viewed' });
  });

  it('defaults features of an old extension to vacancy', () => {
    fromExt({ type: 'hello', v: 1 });
    expect(presenceStore.get().features).toStrictEqual(['vacancy']);
  });

  it('ignores messages from other sources, origins or senders', () => {
    fromExt({ type: 'hello', v: 1 }, null);
    fromExt({ type: 'hello', v: 1 }, window, 'https://evil.example');
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { from: 'callback-app', type: 'hello' },
        source: window,
        origin: location.origin,
      }),
    );
    expect(presenceStore.get().seen).toBe(false);
    expect(states()).toHaveLength(0);
  });
});

describe('messages', () => {
  it('settles a pending mail request', async () => {
    const p = askExtension<{ ok: true }>({ type: 'mail', req: { type: 'ping' } }, 1000);
    const { qid } = last('mail') as { qid: string };
    fromExt({ type: 'mailReply', qid, res: { ok: true, version: '1' } });
    await expect(p).resolves.toStrictEqual({ ok: true, version: '1' });
  });

  it('takes letters, acks them and shows toasts', async () => {
    takeLetters.mockResolvedValue({ read: 2, apps: ['a1'], review: 2 });
    const letters = [{ id: 'm1' }];
    fromExt({ type: 'letters', qid: 'q1', address: 'test.person@example.com', letters });
    await vi.waitFor(() => expect(last('lettersAck')).toMatchObject({ qid: 'q1' }));
    expect(takeLetters).toHaveBeenCalledWith('test.person@example.com', letters);
    expect(toast).toHaveBeenCalledTimes(2);
    expect(toast.mock.calls[0][0]).toBe('Из почты обновлён 1 отклик');
    expect(toast.mock.calls[1][0]).toBe('2 письма ждут проверки');
    toast.mock.calls[0][1]!.action!.onClick();
    expect(location.hash).toBe('#/tracker/a1');
    toast.mock.calls[1][1]!.action!.onClick();
    expect(location.hash).toBe('#/mail/review');
  });

  it('acks letters it did not take without toasts', async () => {
    takeLetters.mockResolvedValue(null);
    fromExt({ type: 'letters', qid: 'q2', address: 'x@y.example', letters: [] });
    await vi.waitFor(() => expect(last('lettersAck')).toMatchObject({ qid: 'q2' }));
    expect(toast).not.toHaveBeenCalled();
  });

  it('does not take letters in the sample space', () => {
    window.localStorage.setItem('callback:space', 'sample');
    fromExt({ type: 'letters', qid: 'q3', address: 'x@y.example', letters: [] });
    expect(takeLetters).not.toHaveBeenCalled();
  });

  it('refuses a vacancy in the sample space and an invalid one in own space', async () => {
    window.localStorage.setItem('callback:space', 'sample');
    fromExt({ type: 'vacancy', qid: 'v1', vacancy: { url: 'https://hh.ru/vacancy/2', text: 'x' } });
    expect(last('refuse')).toMatchObject({ qid: 'v1', reason: 'demo' });
    window.localStorage.removeItem('callback:space');
    fromExt({ type: 'vacancy', qid: 'v2', vacancy: { url: 'nope', text: '' } });
    await vi.waitFor(() => expect(last('refuse')).toMatchObject({ qid: 'v2', reason: 'invalid' }));
  });

  it('acks a known vacancy without a toast', async () => {
    fromExt({
      type: 'vacancy',
      qid: 'v3',
      vacancy: { url: 'https://hh.ru/vacancy/1', text: 'Вакансия аналитика', source: 'hh' },
    });
    await vi.waitFor(() =>
      expect(last('ack')).toMatchObject({ qid: 'v3', id: 'v1', existed: true }),
    );
    expect(toast).not.toHaveBeenCalled();
  });

  it('passes a resume to the resumes screen', () => {
    fromExt({
      type: 'resume',
      qid: 'r1',
      resume: { source: 'hh', url: 'https://hh.ru/resume/1', text: 'Резюме', title: 'Аналитик' },
    });
    expect(incomingResume.get()).toStrictEqual({
      source: 'hh',
      url: 'https://hh.ru/resume/1',
      text: 'Резюме',
    });
    expect(last('resumeAck')).toMatchObject({ qid: 'r1' });
    expect(location.hash).toBe('#/resumes?add=true');
  });

  it('shows a demo notice once per resume in the sample space', () => {
    window.localStorage.setItem('callback:space', 'sample');
    const msg = {
      type: 'resume',
      qid: 'r2',
      resume: { source: 'hh', url: 'u', text: 't', title: 'x' },
    };
    fromExt(msg);
    fromExt(msg);
    expect(toast).toHaveBeenCalledOnce();
    expect(last('resumeAck')).toBeUndefined();
  });
});
