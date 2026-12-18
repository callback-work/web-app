import { anonymize, logSend, modelTarget } from '@/features/privacy/model/outbox';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { trackerApi } from '../api/tracker.api';
import type { Application, StatusChange, TrackerGroups } from '../types';
import type { NextKind, StatusEvent } from '@/shared/model/types';
import { notifyPrefs } from '@/features/notifications/model/prefs';
import { toast } from '@/shared/ui';
import { ApiError } from '@/shared/api/client';

export const trackerKeys = {
  all: ['applications'] as const,
  one: (id: string) => ['applications', id] as const,
};

export const useApplications = () => useQuery({ queryKey: trackerKeys.all, queryFn: trackerApi.list });
export const useApplication = (id: string) => useQuery({ queryKey: trackerKeys.one(id), queryFn: () => trackerApi.get(id) });

const ATTENTION = new Set(['choose_time', 'test', 'confirm_reject', 'offer']);

/** Grouping for T-01: what needs a move from you, interviews ahead, and what is waiting for the employer. */
export function groupApplications(apps: Application[]): TrackerGroups {
  const all = apps.filter((a) => !a.archived);
  const active = all.filter((a) => a.status !== 'saved');
  const lastAt = (a: Application) => a.history[a.history.length - 1]?.at ?? '';
  const byRecent = (x: Application, y: Application) => lastAt(y).localeCompare(lastAt(x));
  return {
    attention: active.filter((a) => ATTENTION.has(nextKind(a) ?? '')).sort(byRecent),
    interviews: active.filter((a) => a.status === 'interview' && !a.needsReview).sort(byRecent),
    waiting: active.filter((a) => !ATTENTION.has(nextKind(a) ?? '') && a.status !== 'interview').sort(byRecent),
    saved: all.filter((a) => a.status === 'saved').sort(byRecent),
  };
}

export const lastEvent = (a: Application) => a.history[a.history.length - 1];
/** When the application was sent. A vacancy saved for later has not been sent yet. */
export const firstSent = (a: Application): string | undefined => a.history.find((h) => h.status !== 'saved')?.at;
/** Applications actually sent: statistics and the week count skip saved vacancies. */
export const wasSent = (a: Application) => firstSent(a) != null;

/** Days since the last event: «12 дней тишины» is the reason to write a reminder (E-01). */
export const silenceDays = (a: Application, now = new Date()) =>
  Math.floor((now.getTime() - new Date(lastEvent(a)?.at ?? now).getTime()) / 86_400_000);

/**
 * F-12: a sent application the company has been silent about for N days (the user's setting) comes back with
 * a reminder. A written reminder restarts the count, «Не напоминать» turns it off for this application.
 */
export function needsReminder(a: Application, days = notifyPrefs.get().silenceDays, now = new Date()) {
  if (a.archived || a.quiet || a.needsReview || !['sent', 'viewed'].includes(a.status)) return false;
  if (a.next && !['wait', 'remind'].includes(a.next.kind)) return false;
  const since = [lastEvent(a)?.at, a.remindedAt].filter(Boolean).sort().at(-1);
  return !!since && now.getTime() - new Date(since).getTime() >= days * 86_400_000;
}

/** The move an application asks for now: the stored one, with the silence rule applied on top. */
export function nextKind(a: Application, days?: number): NextKind | undefined {
  if (a.needsReview) return 'confirm_reject';
  if (needsReminder(a, days)) return 'remind';
  return a.next?.kind === 'remind' ? 'wait' : a.next?.kind;
}

export function useAttentionCount() {
  const q = useApplications();
  return q.data ? groupApplications(q.data).attention.length : 0;
}

function useInvalidate() {
  const qc = useQueryClient();
  return (id?: string) => {
    void qc.invalidateQueries({ queryKey: trackerKeys.all });
    if (id) void qc.invalidateQueries({ queryKey: trackerKeys.one(id) });
  };
}

function useErrorToast() {
  const { t } = useTranslation('common');
  return (e: unknown) => toast(e instanceof ApiError && e.code === 'network' ? t('errors.network') : t('errors.generic'), { tone: 'error' });
}

export function useUndoMail() {
  const inv = useInvalidate();
  const err = useErrorToast();
  return useMutation({ mutationFn: trackerApi.undoMail, onSuccess: (a) => inv(a.id), onError: err });
}

export function useCorrectMail() {
  const inv = useInvalidate();
  const err = useErrorToast();
  return useMutation({ mutationFn: trackerApi.correctMail, onSuccess: (a) => inv(a.id), onError: err });
}

/** F-05: how sure the parser was. A status the user checked is no longer a guess. */
export function confidenceLevel(e: StatusEvent): 'checked' | 'high' | 'medium' {
  if (e.checked) return 'checked';
  return (e.confidence ?? 1) >= 0.85 ? 'high' : 'medium';
}

export function useChangeStatus() {
  const invalidate = useInvalidate();
  const onError = useErrorToast();
  return useMutation({ mutationFn: (c: StatusChange) => trackerApi.changeStatus(c), onSuccess: (a) => invalidate(a.id), onError });
}

export function useResolveReview() {
  const invalidate = useInvalidate();
  const onError = useErrorToast();
  return useMutation({ mutationFn: ({ id, yes }: { id: string; yes: boolean }) => trackerApi.resolveReview(id, yes), onSuccess: (a) => invalidate(a.id), onError });
}

export function useStatusFromMail() {
  const invalidate = useInvalidate();
  const onError = useErrorToast();
  return useMutation({
    mutationFn: trackerApi.fromMail, onError,
    onSuccess: (a, m) => {
      invalidate(a.id);
      // F-37: the letter text went to the model for parsing, without the sender's address.
      const to = modelTarget('mail');
      if (to && m.quote) { const x = anonymize(m.quote); logSend({ kind: 'mail', to, removed: x.removed, sent: x.text, vars: { company: m.company } }); }
    },
  });
}

export function useAddApplication() {
  const invalidate = useInvalidate();
  const onError = useErrorToast();
  return useMutation({ mutationFn: trackerApi.add, onSuccess: () => invalidate(), onError });
}

export function useArchive() {
  const invalidate = useInvalidate();
  const { t } = useTranslation('tracker');
  return useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) => trackerApi.archive(id, archived),
    onSuccess: (a, v) => {
      invalidate(a.id);
      toast(t(v.archived ? 'toast.archived' : 'toast.restored', { company: a.company }), {
        action: { label: t('common:undo'), onClick: () => void trackerApi.archive(a.id, !v.archived).then(() => invalidate(a.id)) },
      });
    },
  });
}

export function useRemove() {
  const invalidate = useInvalidate();
  const { t } = useTranslation('tracker');
  return useMutation({
    mutationFn: (id: string) => trackerApi.remove(id),
    onSuccess: (a) => {
      invalidate();
      toast(t('toast.removed', { company: a.company }), { action: { label: t('common:undo'), onClick: () => void trackerApi.restore(a).then(() => invalidate()) } });
    },
  });
}

export function useUpdateApplication() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: ({ id, patch }: { id: string; patch: Partial<Application> }) => trackerApi.update(id, patch), onSuccess: (a) => invalidate(a.id) });
}
