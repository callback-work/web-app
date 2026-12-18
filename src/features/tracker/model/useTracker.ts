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

export const useApplications = () =>
  useQuery({ queryKey: trackerKeys.all, queryFn: trackerApi.list });
export const useApplication = (id: string) =>
  useQuery({ queryKey: trackerKeys.one(id), queryFn: async () => trackerApi.get(id) });

const ATTENTION = new Set(['choose_time', 'test', 'confirm_reject', 'offer']);

export function groupApplications(apps: Application[]): TrackerGroups {
  const all = apps.filter((a) => !a.archived);
  const active = all.filter((a) => a.status !== 'saved');
  const lastAt = (a: Application) => a.history.at(-1)?.at ?? '';
  const byRecent = (x: Application, y: Application) => lastAt(y).localeCompare(lastAt(x));
  return {
    attention: active.filter((a) => ATTENTION.has(nextKind(a) ?? '')).toSorted(byRecent),
    interviews: active.filter((a) => a.status === 'interview' && !a.needsReview).toSorted(byRecent),
    waiting: active
      .filter((a) => !ATTENTION.has(nextKind(a) ?? '') && a.status !== 'interview')
      .toSorted(byRecent),
    saved: all.filter((a) => a.status === 'saved').toSorted(byRecent),
  };
}

export const lastEvent = (a: Application) => a.history.at(-1);
export const firstSent = (a: Application): string | undefined =>
  a.history.find((h) => h.status !== 'saved')?.at;
export const wasSent = (a: Application) => firstSent(a) != null;

export const silenceDays = (a: Application, now = new Date()) =>
  Math.floor((now.getTime() - new Date(lastEvent(a)?.at ?? now).getTime()) / 86_400_000);

export function needsReminder(
  a: Application,
  days = notifyPrefs.get().silenceDays,
  now = new Date(),
) {
  if (a.archived || a.quiet || a.needsReview || !['sent', 'viewed'].includes(a.status)) {
    return false;
  }
  if (a.next && !['wait', 'remind'].includes(a.next.kind)) {
    return false;
  }
  const since = [lastEvent(a)?.at, a.remindedAt]
    .filter((x): x is string => Boolean(x))
    .toSorted((x, y) => (x < y ? -1 : x > y ? 1 : 0))
    .at(-1);
  return since !== undefined && now.getTime() - new Date(since).getTime() >= days * 86_400_000;
}

export function nextKind(a: Application, days?: number): NextKind | undefined {
  if (a.needsReview) {
    return 'confirm_reject';
  }
  if (needsReminder(a, days)) {
    return 'remind';
  }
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
    if (id) {
      void qc.invalidateQueries({ queryKey: trackerKeys.one(id) });
    }
  };
}

function useErrorToast() {
  const { t } = useTranslation('common');
  return (e: unknown) =>
    toast(
      e instanceof ApiError && e.code === 'network' ? t('errors.network') : t('errors.generic'),
      { tone: 'error' },
    );
}

export function useUndoMail() {
  const inv = useInvalidate();
  const err = useErrorToast();
  return useMutation({
    mutationFn: trackerApi.undoMail,
    onSuccess: (a) => inv(a.id),
    onError: err,
  });
}

export function useCorrectMail() {
  const inv = useInvalidate();
  const err = useErrorToast();
  return useMutation({
    mutationFn: trackerApi.correctMail,
    onSuccess: (a) => inv(a.id),
    onError: err,
  });
}

export function confidenceLevel(e: StatusEvent): 'checked' | 'high' | 'medium' {
  if (e.checked) {
    return 'checked';
  }
  return (e.confidence ?? 1) >= 0.85 ? 'high' : 'medium';
}

export function useChangeStatus() {
  const invalidate = useInvalidate();
  const onError = useErrorToast();
  return useMutation({
    mutationFn: async (c: StatusChange) => trackerApi.changeStatus(c),
    onSuccess: (a) => invalidate(a.id),
    onError,
  });
}

export function useResolveReview() {
  const invalidate = useInvalidate();
  const onError = useErrorToast();
  return useMutation({
    mutationFn: async ({ id, yes }: { id: string; yes: boolean }) =>
      trackerApi.resolveReview(id, yes),
    onSuccess: (a) => invalidate(a.id),
    onError,
  });
}

export function useStatusFromMail() {
  const invalidate = useInvalidate();
  const onError = useErrorToast();
  return useMutation({
    mutationFn: trackerApi.fromMail,
    onError,
    onSuccess: (a) => invalidate(a.id),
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
    mutationFn: async ({ id, archived }: { id: string; archived: boolean }) =>
      trackerApi.archive(id, archived),
    onSuccess: (a, v) => {
      invalidate(a.id);
      const undo = async () => {
        await trackerApi.archive(a.id, !v.archived);
        invalidate(a.id);
      };
      toast(t(v.archived ? 'toast.archived' : 'toast.restored', { company: a.company }), {
        action: {
          label: t('common:undo'),
          onClick: () => {
            void undo();
          },
        },
      });
    },
  });
}

export function useRemove() {
  const invalidate = useInvalidate();
  const { t } = useTranslation('tracker');
  return useMutation({
    mutationFn: async (id: string) => trackerApi.remove(id),
    onSuccess: (a) => {
      invalidate();
      const undo = async () => {
        await trackerApi.restore(a);
        invalidate();
      };
      toast(t('toast.removed', { company: a.company }), {
        action: {
          label: t('common:undo'),
          onClick: () => {
            void undo();
          },
        },
      });
    },
  });
}

export function useUpdateApplication() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Application> }) =>
      trackerApi.update(id, patch),
    onSuccess: (a) => invalidate(a.id),
  });
}
