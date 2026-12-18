import { describe, it, expect, beforeEach } from 'vitest';
import { addReview, clearReview, removeReview, reviewStore } from './review';
import type { ReviewItem } from './review';

const item = (id: string, p: Partial<ReviewItem> = {}): ReviewItem => ({
  id,
  company: 'Альфа Лаб',
  role: '',
  from: 'hr@x.example',
  subject: 's',
  quote: 'q',
  status: 'viewed',
  ...p,
});

beforeEach(() => clearReview());

describe('review queue', () => {
  it('adds items and replaces one with the same id at the end', () => {
    addReview(item('a'));
    addReview(item('b'));
    addReview(item('a', { status: 'offer' }));
    expect(reviewStore.get().items.map((x) => [x.id, x.status])).toStrictEqual([
      ['b', 'viewed'],
      ['a', 'offer'],
    ]);
  });

  it('keeps the last 200 items', () => {
    for (let i = 0; i < 205; i += 1) {
      addReview(item(`i${i}`));
    }
    const ids = reviewStore.get().items.map((x) => x.id);
    expect(ids).toHaveLength(200);
    expect(ids[0]).toBe('i5');
  });

  it('removes one item and clears all', () => {
    addReview(item('a'));
    addReview(item('b'));
    removeReview('a');
    expect(reviewStore.get().items.map((x) => x.id)).toStrictEqual(['b']);
    clearReview();
    expect(reviewStore.get().items).toStrictEqual([]);
  });
});
