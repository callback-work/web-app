import { Navigate, useParams } from '@tanstack/react-router';
import { companyPath } from '@/features/company/model/company';
import { useTarget } from '../model/targets';

/** Old links to a target lead to the company card: the target is a part of it now. */
export function TargetPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const x = useTarget(id);
  return <Navigate to={x ? companyPath(x.company) : '/targets'} replace />;
}
