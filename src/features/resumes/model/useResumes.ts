import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { resumesApi } from '../api/resumes.api';
import type { Resume } from '@/shared/model/types';
import { employersOf, profileStore, saveProfile } from '@/features/profile/model/store';

export const resumeKeys = { all: ['resumes'] as const, one: (id: string) => ['resumes', id] as const };
export const useResumes = () => useQuery({ queryKey: resumeKeys.all, queryFn: resumesApi.list });
export const useResume = (id: string) => useQuery({ queryKey: resumeKeys.one(id), queryFn: () => resumesApi.get(id) });
export const mainResume = (list: Resume[] | undefined) => list?.find((r) => r.main) ?? list?.[0];

function useInv() {
  const qc = useQueryClient();
  // Jobs are scored against the main resume: a change to it is read with the jobs again (vacancies.api rescores).
  return () => { void qc.invalidateQueries({ queryKey: resumeKeys.all }); void qc.invalidateQueries({ queryKey: ['vacancies'] }); };
}
// F-50: a new resume may name new employers. They join the hidden list; ones the user removed stay removed only until then.
const addEmployers = (r: Resume) => saveProfile({ employers: [...new Set([...profileStore.get().employers ?? [], ...employersOf(r)])] });
export const useParseResume = () => { const inv = useInv(); return useMutation({ mutationFn: resumesApi.parse, onSuccess: (r) => { addEmployers(r as Resume); inv(); } }); };
export const useUpdateResume = () => { const inv = useInv(); return useMutation({ mutationFn: ({ id, patch }: { id: string; patch: Partial<Resume> }) => resumesApi.update(id, patch), onSuccess: inv }); };
export const useCopyResume = () => { const inv = useInv(); return useMutation({ mutationFn: resumesApi.copy, onSuccess: inv }); };
export const useRemoveResume = () => { const inv = useInv(); return useMutation({ mutationFn: resumesApi.remove, onSuccess: inv }); };
export const useRestoreResume = () => { const inv = useInv(); return useMutation({ mutationFn: resumesApi.restore, onSuccess: inv }); };
