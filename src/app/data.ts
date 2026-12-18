import { currentSpace, dropSample, loadSpace, writeIdb, ROW_STORES, type Loaded } from '@/shared/lib/idb';
import { fillStored, legacyStored } from '@/shared/lib/storage';
import { fillDb } from '@/shared/api/db';

/** Puts what is to be written into the database and into what was just read, as if it had been there. */
async function fill(loaded: Loaded, kv: [string, unknown][], rows: Partial<Loaded['rows']>) {
  kv.forEach(([k, v]) => loaded.kv.set(k, v));
  for (const s of ROW_STORES) if (rows[s]) loaded.rows[s] = rows[s]!;
  await writeIdb({ kv, rows: Object.fromEntries(ROW_STORES.filter((s) => rows[s]?.length).map((s) => [s, { put: rows[s]!, del: [] }])) });
}

/**
 * Opens the local data before anything reads it: feature stores read their state when their module loads.
 * The example is filled on its first open; the user's own space starts empty, or with what Callback 0.7 kept in localStorage.
 */
export async function openData() {
  const space = currentSpace();
  // Left the example last time: its database goes now, while no tab of this space has it open.
  if (space === 'own') await dropSample();
  const loaded = await loadSpace(space);
  if (loaded.fresh && space === 'sample') {
    const s = await import('@/features/onboarding/model/sample');
    const { scoredKey } = await import('@/features/vacancies/api/vacancies.api');
    const resumes = s.seedResumes();
    const main = resumes.find((r) => r.main) ?? resumes[0];
    // The sample's scores are written for its main resume: they count as scored against it, so they aren't redone.
    const vacancies = s.seedVacancies().map((v) => ({ ...v, scoredWith: scoredKey(main) }));
    await fill(loaded, s.seedStored(), { applications: s.seedApplications(), vacancies, resumes });
  } else if (loaded.fresh) {
    const legacy = legacyStored();
    if (legacy) {
      const d = (legacy.db ?? {}) as Partial<Record<(typeof ROW_STORES)[number], { id: string }[]>> & { version?: number };
      await fill(loaded, [...legacy.kv, ...(typeof d.version === 'number' ? [['dbVersion', d.version] as [string, unknown]] : [])],
        Object.fromEntries(ROW_STORES.map((s) => [s, Array.isArray(d[s]) ? d[s] : []])));
    }
  }
  fillStored(loaded.kv);
  fillDb(loaded.rows);
}
