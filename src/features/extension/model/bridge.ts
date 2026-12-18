import type { QueryClient } from '@tanstack/react-query';
import { db } from '@/shared/api/db';
import { ApiError } from '@/shared/api/client';
import { currentSpace } from '@/shared/lib/idb';
import { i18next } from '@/shared/i18n';
import { toast } from '@/shared/ui';
import { resumeText } from '@/features/vacancies/model/analyze';
import { vacanciesApi, type Captured } from '@/features/vacancies/api/vacancies.api';
import { adaptationStore, packageTexts } from '@/features/adaptation';
import { trackerApi, type BoardStatus } from '@/features/tracker/api/tracker.api';
import { incomingResume, type Incoming } from '@/features/resumes/model/incoming';
import { currentReminders } from '@/features/notifications/model/reminders';
import { notifyPrefs } from '@/features/notifications/model/prefs';
import type { Vacancy } from '@/shared/model/types';
import { markPresent, type ExtFeature } from './presence';

/**
 * F-42: the extension's way in. Callback has no server: the extension's content script on this page passes
 * the jobs sent from other sites, and gets back what the popup needs, the main resume (for the quick score)
 * and the links of the jobs saved (for «already in Callback»). Same protocol as extension/lib/bridge.ts.
 * Only this page talks to it: messages from frames or other origins are ignored.
 */
const PROTOCOL = 1;
const FROM_APP = 'callback-app';
const FROM_EXT = 'callback-ext';

type FromExt =
  | { from: typeof FROM_EXT; type: 'hello'; v: number; version?: string; features?: ExtFeature[] }
  | { from: typeof FROM_EXT; type: 'vacancy'; qid: string; vacancy: Captured }
  | { from: typeof FROM_EXT; type: 'statuses'; qid: string; items: BoardStatus[]; add: boolean }
  | { from: typeof FROM_EXT; type: 'resume'; qid: string; resume: Incoming & { title: string } };

const post = (m: Record<string, unknown>) => window.postMessage({ from: FROM_APP, ...m }, location.origin);

/** The example tells it nothing real: the extension keeps scoring against the user's own resume. */
/** The package's cover letter, for the extension to put into the board's response form. Only a package made. */
function letterOf(v: Vacancy): string | undefined {
  const s = adaptationStore.get().sessions[v.id];
  const r = db.resumes.find((x) => x.id === s?.resumeId);
  if (!s?.generatedAt || !r) return undefined;
  const list = new Intl.ListFormat(i18next.language, { style: 'long', type: 'conjunction' });
  return packageTexts(v, r, s, i18next.getFixedT(null, 'adaptation'), (x) => list.format(x)).cover;
}

function sendState(ask = false) {
  const space = currentSpace();
  const main = db.resumes.find((r) => r.main) ?? db.resumes[0];
  post({
    type: 'state', v: PROTOCOL, space, ...(ask ? { ask: true } : {}),
    resume: space === 'own' && main ? { title: main.title, text: resumeText(main) } : null,
    reminders: currentReminders(),
    saved: space === 'own' ? db.vacancies.filter((v) => v.url).map((v) => {
      const letter = letterOf(v);
      const status = db.applications.find((a) => a.vacancyId === v.id)?.status;
      return { url: v.url, id: v.id, score: v.score, ...(v.quick ? { quick: true } : {}), ...(letter ? { letter } : {}), ...(status ? { status } : {}) };
    }) : [],
  });
}

/** F-06: the board's statuses into the tracker. Never into the example: they're the user's own responses. */
function takeStatuses(qc: QueryClient, qid: string, items: BoardStatus[], add: boolean) {
  if (currentSpace() === 'sample' || !Array.isArray(items)) return;
  trackerApi.fromBoard({ items, add }).then(({ changed, added }) => {
    post({ type: 'statusAck', qid, changed, added });
    void qc.invalidateQueries();
    if (changed + added > 0) toast(i18next.t('extension:statuses', { changed, added }), { action: { label: i18next.t('extension:openTracker'), onClick: () => { location.hash = '#/tracker'; } } });
  }).catch(() => {
    // The statuses stay in the extension and come again with the next Callback tab.
  });
}

/**
 * R-02: the user's resume from a board opens in «add a resume» with its text, to be checked and parsed there:
 * the model and the consent to it work as for a pasted text. In the example it waits in the extension.
 */
let resumeShown: string | null = null;
function takeResume(qid: string, r: Incoming) {
  if (currentSpace() === 'sample') {
    if (resumeShown !== qid) toast(i18next.t('extension:resumeDemo'));
    resumeShown = qid;
    return;
  }
  if (typeof r?.text !== 'string') return;
  incomingResume.set(() => ({ source: r.source, url: r.url, text: r.text }));
  post({ type: 'resumeAck', qid });
  location.hash = '#/resumes?add=true';
}

export function startBridge(qc: QueryClient) {
  window.addEventListener('message', (e: MessageEvent<FromExt>) => {
    if (e.source !== window || e.origin !== location.origin || e.data?.from !== FROM_EXT) return;
    const m = e.data;
    if (m.type === 'hello') {
      markPresent(m.version, Array.isArray(m.features) ? m.features : ['vacancy']);
      return sendState();
    }
    if (m.type === 'statuses') return takeStatuses(qc, m.qid, m.items, m.add);
    if (m.type === 'resume') return takeResume(m.qid, m.resume);
    if (m.type !== 'vacancy') return;
    // A job sent into the example would vanish with it: it waits in the extension for the user's own data.
    if (currentSpace() === 'sample') return post({ type: 'refuse', qid: m.qid, reason: 'demo' });
    vacanciesApi.capture(m.vacancy).then(({ v, existed }) => {
      post({ type: 'ack', qid: m.qid, id: v.id, score: v.score, existed });
      void qc.invalidateQueries();
      if (!existed) toast(i18next.t('extension:got', { title: v.title }), { action: { label: i18next.t('extension:open'), onClick: () => { location.hash = `#/vacancies/${v.id}`; } } });
    }).catch((err: unknown) => {
      // Offline in the dev demo panel or another failure: the job stays in the extension and comes again later.
      if (err instanceof ApiError && err.code === 'invalid') post({ type: 'refuse', qid: m.qid, reason: 'invalid' });
    });
  });
  // The resume or the jobs changed, here or in another tab: the extension hears it at once, not on its next hello.
  let timer: ReturnType<typeof setTimeout> | undefined;
  qc.getQueryCache().subscribe((ev) => {
    const key = ev.query.queryKey[0];
    if (ev.type !== 'updated' || (key !== 'resumes' && key !== 'vacancies' && key !== 'applications')) return;
    clearTimeout(timer);
    timer = setTimeout(() => sendState(), 300);
  });
  // A package made or edited: its letter is ready for the response form. Settings changed: other reminders.
  for (const store of [adaptationStore, notifyPrefs]) {
    store.subscribe(() => {
      clearTimeout(timer);
      timer = setTimeout(() => sendState(), 300);
    });
  }
  // «Who's there?»: an extension that loaded before this page missed nothing, it answers with its hello.
  sendState(true);
}
