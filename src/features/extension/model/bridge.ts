import type { QueryClient } from '@tanstack/react-query';
import { db } from '@/shared/api/db';
import { ApiError } from '@/shared/api/client';
import { currentSpace } from '@/shared/lib/idb';
import { i18next } from '@/shared/i18n';
import { toast } from '@/shared/ui';
import { resumeText } from '@/features/vacancies/model/analyze';
import { vacanciesApi } from '@/features/vacancies/api/vacancies.api';
import type { Captured } from '@/features/vacancies/api/vacancies.api';
import { adaptationStore } from '@/features/adaptation/model/store';
import { packageTexts } from '@/features/adaptation/model/package';
import { trackerApi } from '@/features/tracker/api/tracker.api';
import type { BoardStatus } from '@/features/tracker/api/tracker.api';
import { groupApplications } from '@/features/tracker/model/useTracker';
import { incomingResume } from '@/features/resumes/model/incoming';
import type { Incoming } from '@/features/resumes/model/incoming';
import { currentReminders } from '@/features/notifications/model/reminders';
import { notifyPrefs } from '@/features/notifications/model/prefs';
import type { Vacancy } from '@/shared/model/types';
import { takeLetters } from '@/features/mail/model/incoming';
import type { Letter } from '@/features/mail/model/helper';
import { markPresent } from './presence';
import type { ExtFeature } from './presence';
import { settleExtension } from './rpc';

const PROTOCOL = 1;
const FROM_APP = 'callback-app';
const FROM_EXT = 'callback-ext';

type FromExt =
  | { from: typeof FROM_EXT; type: 'hello'; v: number; version?: string; features?: ExtFeature[] }
  | { from: typeof FROM_EXT; type: 'vacancy'; qid: string; vacancy: Captured }
  | { from: typeof FROM_EXT; type: 'statuses'; qid: string; items: BoardStatus[]; add: boolean }
  | { from: typeof FROM_EXT; type: 'resume'; qid: string; resume: Incoming & { title: string } }
  | { from: typeof FROM_EXT; type: 'mailReply'; qid: string; res: unknown }
  | { from: typeof FROM_EXT; type: 'letters'; qid: string; address: string; letters: Letter[] };

const post = (m: Record<string, unknown>) =>
  window.postMessage({ from: FROM_APP, ...m }, location.origin);

function letterOf(v: Vacancy): string | undefined {
  const s = adaptationStore.get().sessions[v.id];
  const r = db.resumes.find((x) => x.id === s?.resumeId);
  if (!s?.generatedAt || !r) {
    return undefined;
  }
  const list = new Intl.ListFormat(i18next.language, { style: 'long', type: 'conjunction' });
  return packageTexts(v, r, s, i18next.getFixedT(null, 'adaptation'), (x) => list.format(x)).cover;
}

function sendState(ask = false) {
  const space = currentSpace();
  const main = db.resumes.find((r) => r.main) ?? db.resumes[0];
  post({
    type: 'state',
    v: PROTOCOL,
    space,
    ...(ask ? { ask: true } : {}),
    resume: space === 'own' && main ? { title: main.title, text: resumeText(main) } : null,
    reminders: currentReminders(),
    tasks: space === 'own' ? groupApplications(db.applications).attention.length : 0,
    saved:
      space === 'own'
        ? db.vacancies
            .filter((v) => v.url)
            .map((v) => {
              const letter = letterOf(v);
              const status = db.applications.find((a) => a.vacancyId === v.id)?.status;
              return {
                url: v.url,
                id: v.id,
                score: v.score,
                ...(v.quick ? { quick: true } : {}),
                ...(letter ? { letter } : {}),
                ...(status ? { status } : {}),
              };
            })
        : [],
  });
}

function takeStatuses(qc: QueryClient, qid: string, items: BoardStatus[], add: boolean) {
  if (currentSpace() === 'sample' || !Array.isArray(items)) {
    return;
  }
  trackerApi
    .fromBoard({ items, add })
    .then(({ changed, added }) => {
      post({ type: 'statusAck', qid, changed, added });
      void qc.invalidateQueries();
      if (changed + added > 0) {
        toast(i18next.t('extension:statuses', { changed, added }), {
          action: {
            label: i18next.t('extension:openTracker'),
            onClick: () => {
              location.hash = '#/tracker';
            },
          },
        });
      }
    })
    .catch(() => {});
}

function takeMail(qc: QueryClient, qid: string, address: string, letters: Letter[]) {
  if (currentSpace() === 'sample') {
    return;
  }
  takeLetters(address, letters)
    .then((out) => {
      post({ type: 'lettersAck', qid });
      if (!out) {
        return;
      }
      void qc.invalidateQueries();
      const t = i18next.getFixedT(null, 'mail');
      if (out.apps.length > 0) {
        toast(t('incoming.updated', { count: out.apps.length }), {
          icon: 'mail',
          action: {
            label: t('incoming.open'),
            onClick: () => {
              location.hash = out.apps.length === 1 ? `#/tracker/${out.apps[0]}` : '#/tracker';
            },
          },
        });
      }
      if (out.review) {
        toast(t('incoming.review', { count: out.review }), {
          icon: 'mail',
          action: {
            label: t('incoming.check'),
            onClick: () => {
              location.hash = '#/mail/review';
            },
          },
        });
      }
    })
    .catch(() => {});
}

let resumeShown: string | null = null;
function takeResume(qid: string, r: Incoming) {
  if (currentSpace() === 'sample') {
    if (resumeShown !== qid) {
      toast(i18next.t('extension:resumeDemo'));
    }
    resumeShown = qid;
    return;
  }
  if (typeof r?.text !== 'string') {
    return;
  }
  incomingResume.set(() => ({ source: r.source, url: r.url, text: r.text }));
  post({ type: 'resumeAck', qid });
  location.hash = '#/resumes?add=true';
}

export function startBridge(qc: QueryClient) {
  window.addEventListener('message', (e: MessageEvent<FromExt>) => {
    if (e.source !== window || e.origin !== location.origin || e.data?.from !== FROM_EXT) {
      return;
    }
    const m = e.data;
    if (m.type === 'hello') {
      markPresent(m.version, Array.isArray(m.features) ? m.features : ['vacancy']);
      sendState();
      return;
    }
    if (m.type === 'mailReply') {
      settleExtension(m.qid, m.res);
      return;
    }
    if (m.type === 'letters') {
      takeMail(qc, m.qid, m.address, m.letters);
      return;
    }
    if (m.type === 'statuses') {
      takeStatuses(qc, m.qid, m.items, m.add);
      return;
    }
    if (m.type === 'resume') {
      takeResume(m.qid, m.resume);
      return;
    }
    if (m.type !== 'vacancy') {
      return;
    }
    if (currentSpace() === 'sample') {
      post({ type: 'refuse', qid: m.qid, reason: 'demo' });
      return;
    }
    vacanciesApi
      .capture(m.vacancy)
      .then(({ v, existed }) => {
        post({ type: 'ack', qid: m.qid, id: v.id, score: v.score, existed });
        void qc.invalidateQueries();
        if (!existed) {
          toast(i18next.t('extension:got', { title: v.title }), {
            action: {
              label: i18next.t('extension:open'),
              onClick: () => {
                location.hash = `#/vacancies/${v.id}`;
              },
            },
          });
        }
      })
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.code === 'invalid') {
          post({ type: 'refuse', qid: m.qid, reason: 'invalid' });
        }
      });
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  qc.getQueryCache().subscribe((ev) => {
    const key = ev.query.queryKey[0];
    if (
      ev.type !== 'updated' ||
      (key !== 'resumes' && key !== 'vacancies' && key !== 'applications')
    ) {
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(() => sendState(), 300);
  });
  for (const store of [adaptationStore, notifyPrefs]) {
    store.subscribe(() => {
      clearTimeout(timer);
      timer = setTimeout(() => sendState(), 300);
    });
  }
  sendState(true);
}
