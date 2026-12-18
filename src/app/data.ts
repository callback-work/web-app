import { currentSpace, dropSample, loadSpace, writeIdb, ROW_STORES } from '@/shared/lib/idb';
import type { Loaded, RowStore } from '@/shared/lib/idb';
import { fillStored, legacyStored } from '@/shared/lib/storage';
import { fillDb } from '@/shared/api/db';

async function fill(loaded: Loaded, kv: Array<[string, unknown]>, rows: Partial<Loaded['rows']>) {
  for (const [k, v] of kv) {
    loaded.kv.set(k, v);
  }
  const writes: Partial<Record<RowStore, { put: Array<{ id: string }>; del: string[] }>> = {};
  for (const s of ROW_STORES) {
    const list = rows[s];
    if (list) {
      loaded.rows[s] = list;
      if (list.length > 0) {
        writes[s] = { put: list, del: [] };
      }
    }
  }
  await writeIdb({ kv, rows: writes });
}

export async function openData() {
  const space = currentSpace();
  if (space === 'own') {
    await dropSample();
  }
  const loaded = await loadSpace(space);
  if (loaded.fresh && space === 'sample') {
    const s = await import('@/features/onboarding/model/sample');
    const stored = s.seedStored();
    fillStored(new Map(stored));
    const { scoredKey } = await import('@/features/vacancies/api/vacancies.api');
    const resumes = s.seedResumes();
    const main = resumes.find((r) => r.main) ?? resumes[0];
    const vacancies = s.seedVacancies().map((v) => ({ ...v, scoredWith: scoredKey(main) }));
    await fill(loaded, stored, { applications: s.seedApplications(), vacancies, resumes });
  } else if (loaded.fresh) {
    const legacy = legacyStored();
    if (legacy) {
      const d = (legacy.db ?? {}) as Partial<
        Record<(typeof ROW_STORES)[number], Array<{ id: string }>>
      > & { version?: number };
      await fill(
        loaded,
        [
          ...legacy.kv,
          ...(typeof d.version === 'number' ? [['dbVersion', d.version] as [string, unknown]] : []),
        ],
        Object.fromEntries(ROW_STORES.map((s) => [s, Array.isArray(d[s]) ? d[s] : []])),
      );
    }
  }
  fillStored(loaded.kv);
  fillDb(loaded.rows);
}
