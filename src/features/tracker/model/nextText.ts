import type { TFunction } from 'i18next';
import type { Format } from '@/shared/lib/intl';
import type { Application } from '../types';
import { nextKind, silenceDays } from './useTracker';

export function nextText(a: Application, t: TFunction, f: Format): string {
  if (a.status === 'saved') {
    return t('tracker:next.saved');
  }
  const k = nextKind(a);
  switch (k) {
    case 'choose_time': {
      return t('tracker:next.choose_time', {
        options: f.list((a.interview?.options ?? []).map((o) => f.day(o))),
      });
    }
    case 'test': {
      return t('tracker:next.test', { date: f.day(a.testTask?.due ?? a.next?.due ?? '') });
    }
    case 'confirm_reject': {
      return t('tracker:next.confirm_reject');
    }
    case 'prepare': {
      return t('tracker:next.prepare', { date: f.dayTime(a.interview?.at ?? a.next?.due ?? '') });
    }
    case 'remind': {
      return t('tracker:next.remind', { days: t('common:days', { count: silenceDays(a) }) });
    }
    case 'offer': {
      return t('tracker:next.offer');
    }
    case 'wait':
    case undefined: {
      break;
    }
  }
  return t('tracker:next.wait');
}
