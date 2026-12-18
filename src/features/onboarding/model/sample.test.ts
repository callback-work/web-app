import { describe, it, expect } from 'vitest';
import { canTransition } from '@/shared/model/types';
import type { AppStatus } from '@/shared/model/types';
import { seedApplications, seedResumes, seedStored, seedVacancies } from './sample';

const unique = (ids: string[]) => new Set(ids).size === ids.length;

describe('sample data', () => {
  const apps = seedApplications();
  const vacancies = seedVacancies();
  const resumes = seedResumes();

  it('has unique ids', () => {
    expect(unique(apps.map((a) => a.id))).toBe(true);
    expect(unique(vacancies.map((v) => v.id))).toBe(true);
    expect(unique(resumes.map((r) => r.id))).toBe(true);
    expect(unique(seedStored().map(([k]) => k))).toBe(true);
  });

  it('links applications and vacancies both ways', () => {
    for (const a of apps.filter((x) => x.vacancyId)) {
      expect(vacancies.map((v) => v.id)).toContain(a.vacancyId);
    }
    for (const v of vacancies.filter((x) => x.applicationId)) {
      expect(apps.find((a) => a.id === v.applicationId)?.vacancyId).toBe(v.id);
    }
  });

  it('has exactly one main resume', () => {
    expect(resumes.filter((r) => r.main)).toHaveLength(1);
  });

  it('has valid dated histories', () => {
    for (const a of apps) {
      expect(a.history.length).toBeGreaterThan(0);
      for (const h of a.history) {
        expect(Number.isNaN(new Date(h.at).getTime())).toBe(false);
      }
      const order = a.history.map((h) => h.status as AppStatus);
      for (let i = 1; i < order.length; i++) {
        expect(canTransition(order[i - 1], order[i])).toBe(true);
      }
    }
  });

  it('returns fresh copies each call', () => {
    const a = seedApplications();
    a[0].company = 'changed';
    expect(seedApplications()[0].company).not.toBe('changed');
  });

  it('seeds stored profile, mail and outbox', () => {
    const kv = Object.fromEntries(seedStored());
    expect(kv.profile).toMatchObject({ roles: expect.any(Array), pace: 'normal' });
    expect(kv.mail).toMatchObject({ status: 'connected' });
    expect((kv.outbox as { list: unknown[] }).list.length).toBeGreaterThan(0);
  });
});
