import { i18next } from '@/shared/i18n';
import { db } from '@/shared/api/db';
import { createStore } from '@/shared/lib/store';
import { trackerApi } from '@/features/tracker/api/tracker.api';
import { ruleFor } from '@/features/tracker/model/corrections';
import { SURE, modelReady, readByModel, readByRules, relevant } from './classify';
import type { Reading } from './classify';
import { addReview } from './review';
import type { Letter } from './helper';

const SEEN_MAX = 3000;

const seenStore = createStore<{ ids: string[] }>({ ids: [] }, 'mail-seen');

export interface Outcome {
  read: number;
  apps: string[];
  review: number;
}

async function readOne(l: Letter, name?: string): Promise<Reading | null> {
  const apps = db.applications;
  if (!relevant(l, apps)) {
    return null;
  }
  let r = readByRules(l, apps);
  if (modelReady()) {
    try {
      r = await readByModel(l, apps, name);
    } catch {
      r = readByRules(l, apps);
    }
  }
  const rule = ruleFor(`${l.subject}. ${l.text}`);
  if (rule) {
    r = { ...r, status: rule.now, confidence: 0.95, quote: r.quote || rule.quote || '' };
  }
  return r.status === 'none' ? null : r;
}

export interface Step {
  app?: string;
  review?: boolean;
}

export async function processLetters(
  letters: Letter[],
  onStep?: (s: Step) => void,
): Promise<Outcome> {
  const out: Outcome = { read: letters.length, apps: [], review: 0 };
  const seen = new Set(seenStore.get().ids);
  const name = (db.resumes.find((x) => x.main) ?? db.resumes[0])?.name;
  for (const l of letters) {
    if (seen.has(l.id)) {
      onStep?.({});
      continue;
    }
    seen.add(l.id);
    const r = await readOne(l, name);
    if (!r || r.status === 'none') {
      onStep?.({});
      continue;
    }
    const status = r.status;
    if (r.company && r.confidence >= SURE) {
      const a = await trackerApi.fromMail({
        company: r.company,
        from: l.from.address,
        status,
        quote: r.quote,
        title: r.role || i18next.t('mail:review.noRole'),
        letterId: l.id,
        confidence: r.confidence,
        checked: false,
      });
      if (!out.apps.includes(a.id)) {
        out.apps.push(a.id);
      }
      onStep?.({ app: a.id });
      continue;
    }
    addReview({
      id: l.id,
      letterId: l.id,
      company: r.company || l.from.name || l.from.address,
      role: r.role,
      from: l.from.address,
      subject: l.subject,
      date: l.date,
      quote: r.quote || l.subject,
      status,
    });
    out.review += 1;
    onStep?.({ review: true });
  }
  seenStore.set({ ids: [...seen].slice(-SEEN_MAX) });
  return out;
}
