import { describe, expect, it } from 'vitest';
import { canTransition, STATUS_ORDER } from './types';
import type { AppStatus } from './types';
import { CITIES, FIELDS, ROLES, UNIVERSITIES } from './dictionaries';

describe('canTransition', () => {
  it('moves only forward along the funnel', () => {
    expect(canTransition('saved', 'sent')).toBe(true);
    expect(canTransition('sent', 'interview')).toBe(true);
    expect(canTransition('interview', 'offer')).toBe(true);
    expect(canTransition('invited', 'viewed')).toBe(false);
    expect(canTransition('sent', 'sent')).toBe(false);
  });

  it('allows rejecting or closing any open application', () => {
    for (const s of STATUS_ORDER.filter((x) => x !== 'offer')) {
      expect(canTransition(s, 'rejected')).toBe(true);
      expect(canTransition(s, 'closed')).toBe(true);
    }
  });

  it('locks final statuses', () => {
    const all: AppStatus[] = [...STATUS_ORDER, 'rejected', 'closed'];
    for (const from of ['offer', 'rejected', 'closed'] as const) {
      for (const to of all) {
        expect(canTransition(from, to)).toBe(false);
      }
    }
  });

  it('orders the funnel from saved to offer', () => {
    expect(STATUS_ORDER).toStrictEqual([
      'saved',
      'sent',
      'viewed',
      'test_task',
      'invited',
      'interview',
      'offer',
    ]);
  });
});

describe('dictionaries', () => {
  it('have unique non-empty entries', () => {
    for (const list of [CITIES, ROLES, UNIVERSITIES, FIELDS]) {
      expect(list.length).toBeGreaterThan(5);
      expect(new Set(list).size).toBe(list.length);
      for (const x of list) {
        expect(x.trim()).toBe(x);
      }
    }
  });
});
