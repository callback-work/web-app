import type { AppStatus } from '@/shared/model/types';

export type BadgeVariant =
  | 'neutral'
  | 'info'
  | 'success'
  | 'warning'
  | 'error'
  | 'gray'
  | 'beryl'
  | 'amethyst'
  | 'pink'
  | 'orange';

export const STAGE_TONE: Record<AppStatus | 'review', BadgeVariant> = {
  saved: 'gray',
  sent: 'info',
  viewed: 'beryl',
  test_task: 'orange',
  invited: 'amethyst',
  interview: 'pink',
  offer: 'success',
  rejected: 'error',
  closed: 'gray',
  review: 'warning',
};
