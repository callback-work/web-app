import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { ErrorLine, SkeletonRows } from './layout';

export function QueryView<T>({
  q,
  children,
  skeleton,
  empty,
  isEmpty,
}: {
  q: UseQueryResult<T>;
  children: (data: T) => ReactNode;
  skeleton?: ReactNode;
  empty?: ReactNode;
  isEmpty?: (data: T) => boolean;
}) {
  if (q.isPending) {
    return <>{skeleton ?? <SkeletonRows />}</>;
  }
  if (q.isError) {
    return <ErrorLine onRetry={async () => q.refetch()} />;
  }
  const data = q.data as T;
  const blank = isEmpty ? isEmpty(data) : Array.isArray(data) && data.length === 0;
  if (blank && empty) {
    return <>{empty}</>;
  }
  return <>{children(data)}</>;
}
